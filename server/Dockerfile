# VersoPad PocketBase sync server image.
# The PocketBase binary is downloaded at build time from the official
# GitHub releases and SHA-256 verified. Both build args are REQUIRED:
# pin an exact version and copy its checksum from the official release
# page. There is deliberately no default/"latest" fallback.
FROM alpine:3.21
ARG PB_VERSION
ARG PB_SHA256
RUN test -n "$PB_VERSION" || (echo "PB_VERSION build arg is required (pin an exact PocketBase release)" && exit 1)
RUN test -n "$PB_SHA256" || (echo "PB_SHA256 build arg is required (checksum from the official release page)" && exit 1)
RUN apk add --no-cache ca-certificates unzip wget \
 && wget -q "https://github.com/pocketbase/pocketbase/releases/download/v${PB_VERSION}/pocketbase_${PB_VERSION}_linux_amd64.zip" -O /tmp/pocketbase.zip \
 && echo "${PB_SHA256}  /tmp/pocketbase.zip" | sha256sum -c - \
 && unzip /tmp/pocketbase.zip pocketbase -d /usr/local/bin \
 && rm /tmp/pocketbase.zip \
 && adduser -D -H pocketbase \
 && mkdir -p /pb_data \
 && chown pocketbase:pocketbase /pb_data
USER pocketbase
VOLUME ["/pb_data"]
EXPOSE 8090
# Bound to all interfaces INSIDE the container only; compose publishes
# it on 127.0.0.1 and TLS is terminated by the reverse proxy.
CMD ["/usr/local/bin/pocketbase", "serve", "--http=0.0.0.0:8090", "--dir=/pb_data"]
