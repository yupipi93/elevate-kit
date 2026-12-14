#!/usr/bin/env python3
"""Serve dist/ the way deploy/nginx.conf does, without docker: same MIME map, same headers
(CSP included), same locations, redirects and cache rules. Python 3.8+, standard library only.

    python3 build/build.py && python3 tests/serve_dist.py            # http://127.0.0.1:8321/
    python3 tests/serve_dist.py --dist /tmp/d --port 8322

Nothing is copied from the conf files: they are parsed at start, so this server cannot drift
from what production sends. Includes are mapped back to the repository through the COPY lines
of deploy/Dockerfile. A directive this file does not understand stops it with an error instead
of being ignored; add support here when nginx.conf grows.
"""

import argparse
import http.server
import os
import posixpath
import re
import socketserver
import sys
import threading
import urllib.parse

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(HERE)
# nginx adds headers without "always" only to these statuses.
ADD_HEADER_OK = {200, 201, 204, 206, 301, 302, 303, 304, 307, 308}
# text/html is always in charset_types, whatever the conf lists.
CHARSET_ALWAYS = {"text/html"}
# Server-level directives that change nothing for a static file server like this one.
SERVER_NOOP = {"listen", "server_name", "root", "server_tokens", "client_max_body_size"}
LOCATION_DIRECTIVES = {"include", "add_header", "try_files", "return", "default_type"}
REASONS = {200: "OK", 301: "Moved Permanently", 302: "Found", 400: "Bad Request", 403: "Forbidden",
           404: "Not Found", 405: "Not Allowed"}


class ConfError(Exception):
    pass


def tokenize(text):
    """nginx tokens: words, quoted strings, '{', '}', ';'. ${var} stays inside its word."""
    toks, i, n = [], 0, len(text)
    while i < n:
        c = text[i]
        if c.isspace():
            i += 1
        elif c == "#":
            while i < n and text[i] != "\n":
                i += 1
        elif c in "{};":
            toks.append(c)
            i += 1
        elif c in "'\"":
            j = i + 1
            buf = []
            while j < n and text[j] != c:
                if text[j] == "\\" and j + 1 < n:
                    j += 1
                buf.append(text[j])
                j += 1
            toks.append(("str", "".join(buf)))
            i = j + 1
        else:
            j = i
            while j < n and not text[j].isspace() and text[j] not in ";'\"":
                if text[j] == "$" and j + 1 < n and text[j + 1] == "{":
                    j = text.index("}", j) + 1
                    continue
                if text[j] in "{}":
                    break
                j += 1
            toks.append(("str", text[i:j]))
            i = j
    return toks


def parse_block(toks, pos):
    """Returns (list of (name, args, block_or_None), new_pos)."""
    items = []
    while pos < len(toks):
        t = toks[pos]
        if t == "}":
            return items, pos + 1
        words = []
        while toks[pos] not in ("{", ";", "}"):
            words.append(toks[pos][1])
            pos += 1
        if toks[pos] == "}":
            raise ConfError("missing ';' after %r" % " ".join(words))
        if toks[pos] == ";":
            items.append((words[0], words[1:], None))
            pos += 1
        else:
            block, pos = parse_block(toks, pos + 1)
            items.append((words[0], words[1:], block))
    return items, pos


def dockerfile_copies(path):
    """Map container paths to repository paths from 'COPY src dest' lines (no --from)."""
    out = {}
    with open(path, encoding="utf-8") as fh:
        for line in fh:
            parts = line.split()
            if len(parts) == 3 and parts[0] == "COPY":
                out[parts[2]] = os.path.join(REPO, parts[1])
    return out


class Location:
    def __init__(self, modifier, pattern, directives):
        self.modifier, self.pattern = modifier, pattern
        self.regex = re.compile(pattern, re.I if modifier == "~*" else 0) if modifier in ("~", "~*") else None
        self.headers = []        # (name, value, always)
        self.try_files = None
        self.ret = None
        self.default_type = None
        for name, args in directives:
            if name == "add_header":
                self.headers.append((args[0], args[1], len(args) > 2 and args[2] == "always"))
            elif name == "try_files":
                self.try_files = args
            elif name == "return":
                self.ret = (int(args[0]), args[1] if len(args) > 1 else "")
            elif name == "default_type":
                self.default_type = args[0]

    def __repr__(self):
        return "location %s %s" % (self.modifier or "", self.pattern)


class Conf:
    def __init__(self, nginx_conf=None, dockerfile=None):
        nginx_conf = nginx_conf or os.path.join(REPO, "deploy", "nginx.conf")
        dockerfile = dockerfile or os.path.join(REPO, "deploy", "Dockerfile")
        self.copies = dockerfile_copies(dockerfile)
        with open(nginx_conf, encoding="utf-8") as fh:
            items, _ = parse_block(tokenize(fh.read()), 0)
        servers = [b for n, a, b in items if n == "server"]
        if len(servers) != 1:
            raise ConfError("expected one server block, found %d" % len(servers))
        self.types, self.default_type = {}, "text/plain"
        self.charset, self.charset_types = None, set(CHARSET_ALWAYS)
        self.locations = []
        for name, args, block in servers[0]:
            if name == "types":
                for mime, exts, _ in block:
                    for e in exts:
                        self.types[e.lower()] = mime
            elif name == "default_type":
                self.default_type = args[0]
            elif name == "charset":
                self.charset = None if args[0] == "off" else args[0]
            elif name == "charset_types":
                self.charset_types |= set(args)
            elif name in ("absolute_redirect", "autoindex"):
                if args[0] != "off":
                    raise ConfError("%s %s is not supported here (relative redirects, no listing)" % (name, args[0]))
            elif name == "location":
                mod, pat = (args[0], args[1]) if len(args) == 2 else ("", args[0])
                self.locations.append(Location(mod, pat, self._expand(block)))
            elif name not in SERVER_NOOP:
                raise ConfError("serve_dist.py does not understand server directive %r" % name)

    def _expand(self, block):
        out = []
        for name, args, sub in block:
            if sub is not None or name not in LOCATION_DIRECTIVES:
                raise ConfError("serve_dist.py does not understand location directive %r" % name)
            if name == "include":
                path = self.copies.get(args[0])
                if not path:
                    raise ConfError("include %s: no COPY line in deploy/Dockerfile puts a file there" % args[0])
                with open(path, encoding="utf-8") as fh:
                    inc, _ = parse_block(tokenize(fh.read()), 0)
                out.extend(self._expand(inc))
            else:
                out.append((name, args))
        return out

    def match(self, uri):
        """nginx order: exact, then the longest prefix if ^~, then regex in order, then the prefix."""
        for loc in self.locations:
            if loc.modifier == "=" and loc.pattern == uri:
                return loc, None
        prefix = None
        for loc in self.locations:
            if loc.modifier in ("", "^~") and uri.startswith(loc.pattern):
                if prefix is None or len(loc.pattern) > len(prefix.pattern):
                    prefix = loc
        if prefix is not None and prefix.modifier == "^~":
            return prefix, None
        for loc in self.locations:
            if loc.regex is not None:
                m = loc.regex.search(uri)
                if m:
                    return loc, m
        return prefix, None

    def mime(self, path, loc):
        ext = posixpath.splitext(path)[1][1:].lower()
        mime = self.types.get(ext) if ext else None
        if mime is None:
            mime = (loc.default_type if loc and loc.default_type else self.default_type)
        if self.charset and mime in self.charset_types:
            mime += "; charset=" + self.charset
        return mime


def expand(value, uri, request_uri, m):
    def sub(x):
        name = x.group(1) or x.group(2)
        if name.isdigit():
            return (m.group(int(name)) or "") if m else ""
        if name == "uri":
            return uri
        if name == "request_uri":
            return request_uri
        raise ConfError("variable $%s is not supported" % name)
    return re.sub(r"\$\{(\w+)\}|\$(\w+)", sub, value)


def resolve(conf, root, method, raw_target, _depth=0):
    """Answer one request like nginx would. Returns (status, [(header, value)], body bytes)."""
    if method not in ("GET", "HEAD"):
        return error(conf, conf.match(urllib.parse.urlsplit(raw_target).path or "/")[0], 405)
    split = urllib.parse.urlsplit(raw_target)
    uri = urllib.parse.unquote(split.path or "/")
    norm = posixpath.normpath(uri)
    if not uri.startswith("/") or ".." in uri.split("/") or "\x00" in uri:
        return error(conf, None, 400)
    if uri.endswith("/") and norm != "/":
        norm += "/"
    uri = norm
    loc, m = conf.match(uri)
    if loc is None:
        return error(conf, None, 404)
    if loc.ret:
        code, target = loc.ret
        if 300 <= code < 400:
            return redirect(loc, code, expand(target, uri, raw_target, m))
        return finish(code, location_headers(loc, code), b"")
    candidates = loc.try_files or ["$uri", "=404"]
    for item in candidates[:-1]:
        path = expand(item, uri, raw_target, m)
        full = os.path.join(root, path.lstrip("/"))
        if os.path.isfile(full):
            return serve_file(conf, loc, full, path)
    last = expand(candidates[-1], uri, raw_target, m)
    if last.startswith("="):
        code = int(last[1:])
        if code == 404 and loc.try_files is None:
            full = os.path.join(root, uri.lstrip("/"))
            if os.path.isdir(full) and not uri.endswith("/"):  # static module: add the slash
                return redirect(loc, 301, uri + "/")
        return error(conf, loc, code)
    if _depth > 5:
        return error(conf, loc, 500)
    return resolve(conf, root, method, last, _depth + 1)  # internal redirect


def redirect(loc, code, target):
    """nginx answers a redirect with a small HTML body, typed text/html without a charset."""
    text = "<html>\r\n<head><title>%d %s</title></head>\r\n<body>\r\n<center><h1>%d %s</h1></center>\r\n" \
           "<hr><center>nginx</center>\r\n</body>\r\n</html>\r\n" % (code, REASONS.get(code, ""), code, REASONS.get(code, ""))
    return finish(code, [("Content-Type", "text/html"), ("Location", target)] + location_headers(loc, code), text.encode())


def location_headers(loc, status):
    return [(n, v) for n, v, always in (loc.headers if loc else []) if always or status in ADD_HEADER_OK]


def serve_file(conf, loc, full, path):
    with open(full, "rb") as fh:
        body = fh.read()
    headers = [("Content-Type", conf.mime(path, loc))] + location_headers(loc, 200)
    return finish(200, headers, body)


def error(conf, loc, code):
    text = "<html>\r\n<head><title>%d %s</title></head>\r\n<body>\r\n<center><h1>%d %s</h1></center>\r\n" \
           "<hr><center>nginx</center>\r\n</body>\r\n</html>\r\n" % (code, REASONS.get(code, ""), code, REASONS.get(code, ""))
    return finish(code, [("Content-Type", "text/html; charset=" + (conf.charset or "utf-8"))] + location_headers(loc, code),
                  text.encode())


def finish(code, headers, body):
    return code, headers + [("Content-Length", str(len(body)))], body


class Handler(http.server.BaseHTTPRequestHandler):
    server_version = "nginx"
    sys_version = ""
    protocol_version = "HTTP/1.1"

    def _answer(self, method):
        code, headers, body = resolve(self.server.conf, self.server.root, method, self.path)
        self.send_response(code, REASONS.get(code))
        for k, v in headers:
            self.send_header(k, v)
        self.end_headers()
        if method != "HEAD":
            self.wfile.write(body)

    def do_GET(self):
        self._answer("GET")

    def do_HEAD(self):
        self._answer("HEAD")

    def do_POST(self):
        self._answer("POST")

    def log_message(self, fmt, *args):
        if not self.server.quiet:
            sys.stderr.write("%s %s\n" % (self.address_string(), fmt % args))


class Server(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


def make_server(root, port=0, host="127.0.0.1", conf=None, quiet=True):
    srv = Server((host, port), Handler)
    srv.conf = conf or Conf()
    srv.root = os.path.abspath(root)
    srv.quiet = quiet
    return srv


def start_background(root, port=0, host="127.0.0.1"):
    """Start a server in a daemon thread; returns it (call .shutdown() and .server_close())."""
    srv = make_server(root, port, host)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


def main(argv=None):
    ap = argparse.ArgumentParser(description="Serve dist/ with the headers and MIME map of deploy/nginx.conf.")
    ap.add_argument("--dist", default=os.path.join(REPO, "dist"))
    ap.add_argument("--port", type=int, default=8321, help="local preview ports are 8321 to 8329")
    ap.add_argument("--host", default="127.0.0.1")
    args = ap.parse_args(argv)
    if not os.path.isfile(os.path.join(args.dist, "index.html")):
        print("serve_dist.py: %s has no index.html; run python3 build/build.py first" % args.dist, file=sys.stderr)
        return 1
    srv = make_server(args.dist, args.port, args.host, quiet=False)
    print("serving %s at http://%s:%d/ (headers from deploy/nginx.conf); Ctrl-C stops" % (args.dist, args.host, args.port))
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        srv.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
