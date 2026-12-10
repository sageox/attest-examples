# The suite's app forge (forge.py): git over smart HTTP plus a release page.
FROM python:3.13-alpine
# Alpine ships `git http-backend` (the smart-HTTP server) in git-daemon.
RUN apk add --no-cache git git-daemon
COPY forge.py /forge.py
EXPOSE 8080
ENTRYPOINT ["python3", "/forge.py"]
