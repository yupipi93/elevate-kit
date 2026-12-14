# Build: assemble dist/ (site, raw kit, zip, prompt, llms.txt, health) with Python, standard
# library only. Run: unprivileged nginx on :8080.
FROM python:3-alpine@sha256:f45f653bdb4fe612ace86462b88f185fbcd54d2a000bff80be87fc09e1605732 AS build
# Optional: the build time written into health.json (seconds since 1970); default is now.
ARG SOURCE_DATE_EPOCH
WORKDIR /src
COPY RELEASE ./
COPY build ./build
COPY kit ./kit
COPY site ./site
RUN python3 build/build.py --out /src/dist

# Current stable line, pinned by digest; bump it on each release.
FROM nginxinc/nginx-unprivileged:stable-alpine@sha256:f5116ed4606f3eb015dd4a8e28cb9b351476dc0ad4bc6e9f93b19cec130cdf03
# The upstream tag lags security fixes: pull Alpine's, and nginx from nginx.org's
# own repo (its signing key ships in the image). Drop this once the tag catches up.
USER root
RUN apk upgrade --no-cache \
 && apk add --no-cache -X https://nginx.org/packages/alpine/v3.24/main \
      nginx=1.30.8-r1 nginx-module-geoip=1.30.8-r1 nginx-module-image-filter=1.30.8-r1 \
      nginx-module-xslt=1.30.8-r1 nginx-module-njs=1.30.8.1.0.2-r1
USER 101
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY deploy/headers.conf /etc/nginx/snippets/headers.conf
COPY --from=build /src/dist /usr/share/nginx/html
EXPOSE 8080
