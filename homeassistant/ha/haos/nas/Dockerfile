# The suite's NAS: a Samba server the HA OS VM mounts as network storage.
FROM alpine:3.22
RUN apk add --no-cache samba-server
COPY smb.conf /etc/samba/smb.conf
COPY start.sh /start.sh
EXPOSE 445
ENTRYPOINT ["/bin/sh", "/start.sh"]
