#!/bin/bash
cd /home/ubuntu/.openclaw/workspace-gestor-api-drs/apps/panel-contador
export PORT=3003
exec /usr/bin/node server.js
