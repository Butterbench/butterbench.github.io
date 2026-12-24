"""Tiny fake Home Assistant for tests: /local/ files and /api/websocket, bound to 127.0.0.1 only."""
import base64, hashlib, http.server, json, socket, socketserver, struct, threading
TOKEN = "test-token-that-must-not-leak"
def frame(s):
    b = s.encode(); n = len(b)
    h = b"\x81" + (bytes([n]) if n < 126 else b"\x7e" + struct.pack(">H", n) if n < 65536 else b"\x7f" + struct.pack(">Q", n))
    return h + b
class FakeHA:
    def __init__(self, states, port=0, root=None, config=None):
        self.states = {s["entity_id"]: s for s in states}; self.received = []; self.auths = 0; self.conns = []; self.refuse = False
        self.root = root; self.config = config or {"unit_system": {"temperature": "°C"}, "version": "2026.12.1"}
        me = self
        class H(http.server.SimpleHTTPRequestHandler):
            def __init__(s, *a, **k): super().__init__(*a, directory=str(root or "/nonexistent"), **k)
            def log_message(s, *a): pass
            def do_GET(s):
                if s.path == "/api/websocket" and "websocket" in s.headers.get("Upgrade", "").lower(): return me.ws(s)
                if s.path.startswith("/local/"): s.path = s.path[6:]; return super().do_GET()
                s.send_error(404)
        class S(socketserver.ThreadingMixIn, http.server.HTTPServer): daemon_threads = True; allow_reuse_address = True
        self.srv = S(("127.0.0.1", port), H); self.port = self.srv.server_address[1]
        threading.Thread(target=self.srv.serve_forever, daemon=True).start()
    def ws(self, h):
        if self.refuse: h.send_error(503); return
        k = h.headers["Sec-WebSocket-Key"] + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"
        h.wfile.write(("HTTP/1.1 101 X\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " + base64.b64encode(hashlib.sha1(k.encode()).digest()).decode() + "\r\n\r\n").encode())
        c = h.connection; h.close_connection = True
        send = lambda o: c.sendall(frame(json.dumps(o)))
        send({"type": "auth_required", "ha_version": "2026.12.1"})
        def rd(n):
            b = b""
            while len(b) < n:
                x = c.recv(n - len(b))
                if not x: raise EOFError
                b += x
            return b
        try:
            while True:
                a, l = rd(2); n = l & 127
                if n == 126: n = struct.unpack(">H", rd(2))[0]
                elif n == 127: n = struct.unpack(">Q", rd(8))[0]
                m = rd(4); d = bytes(x ^ m[i % 4] for i, x in enumerate(rd(n)))
                if a & 15 == 8: return
                if a & 15 != 1: continue
                o = json.loads(d); self.received.append(o); t = o.get("type")
                if t == "auth":
                    if o["access_token"] == TOKEN: self.auths += 1; self.conns.append(c); send({"type": "auth_ok", "ha_version": "2026.12.1"})
                    else: send({"type": "auth_invalid", "message": "Invalid access token or password"}); return
                elif t == "ping": send({"id": o["id"], "type": "pong"})
                elif t == "get_states": send({"id": o["id"], "type": "result", "success": True, "result": list(self.states.values())})
                elif t == "get_config": send({"id": o["id"], "type": "result", "success": True, "result": self.config})
                else: send({"id": o["id"], "type": "result", "success": True, "result": None})
        except (EOFError, OSError): pass
        finally:
            if c in self.conns: self.conns.remove(c)
    def change(self, eid, state, **attrs):
        s = self.states.setdefault(eid, {"entity_id": eid, "attributes": {}}); s["state"] = state; s["attributes"] = {**s["attributes"], **attrs}
        for c in list(self.conns): c.sendall(frame(json.dumps({"id": 2, "type": "event", "event": {"event_type": "state_changed", "data": {"entity_id": eid, "new_state": s}}})))
    def drop(self):
        for c in list(self.conns):
            try: c.shutdown(socket.SHUT_RDWR)
            except OSError: pass
    def stop(self): self.drop(); self.srv.shutdown(); self.srv.server_close()
