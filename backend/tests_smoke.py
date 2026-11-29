from fastapi.testclient import TestClient
from app.main import app, init_db
init_db()
c = TestClient(app)
r = c.post("/api/auth/register", json={"email": "t%d@x.com" % __import__("time").time_ns(), "name": "T", "password": "123456"})
h = {"Authorization": "Bearer " + r.json()["token"]}
b = c.post("/api/leitner/boxes", json={"name": "A1"}, headers=h).json()["id"]
print(c.post(f"/api/leitner/boxes/{b}/cards", json={"word": "Haus", "meaning": "خانه"}, headers=h).json())
x = c.get("/api/leitner/sample.xlsx").content
print(c.post(f"/api/leitner/boxes/{b}/import", files={"file": ("s.xlsx", x)}, headers=h).json())
q = c.get(f"/api/leitner/boxes/{b}/review", headers=h).json()["cards"]; print(len(q))
print(c.post(f"/api/leitner/cards/{q[0]['id']}/answer", json={"known": True}, headers=h).json()["level"])
print(c.get("/api/learn/courses", headers=h).json())
