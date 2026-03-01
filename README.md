# Family LAN Web App

A no-cloud web app for a family or small network. It includes:
- Shared grocery list
- Shared chore tracker
- Shared family notes feed

## Run

```bash
node server.js
```

or

```bash
npm start
```

Then open:
- Local machine: `http://localhost:3000`
- Other devices on WiFi: `http://192.168.1.5:3000` (replace with your computer's LAN IP)

## Notes

- Data is stored locally in `data/store.json`.
- The server binds to `0.0.0.0` so LAN devices can connect.
- To find your current LAN IP on Windows, run:

```powershell
ipconfig
```

Look for IPv4 under your active WiFi adapter.
