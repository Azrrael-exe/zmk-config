.PHONY: ui

# Layout editor at http://127.0.0.1:8058/ (override the port: make ui PORT=9000)
ui:
	node web/server.js
