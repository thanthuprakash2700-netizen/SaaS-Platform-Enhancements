import { useEffect, useState } from "react";
import api from "../api/client";

export default function Notifications() {
  const [items, setItems] = useState([]);

  const loadNotifications = async () => {
    const res = await api.get("/notifications/");
    setItems(res.data || []);
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  const markRead = async (id) => {
    await api.post(`/notifications/${id}/read`);
    loadNotifications();
  };

  return (
    <div>
      <h2>Notifications</h2>
      {items.length === 0 && <p>No notifications yet.</p>}
      <ul style={{ listStyle: "none", padding: 0 }}>
        {items.map((n) => (
          <li key={n.id} style={{ border: "1px solid #ddd", padding: 10, marginBottom: 8 }}>
            <strong>{n.title}</strong> - {n.message}
            <div>
              <small>{n.type} | {n.is_read ? "Read" : "Unread"}</small>
            </div>
            {!n.is_read && <button onClick={() => markRead(n.id)}>Mark Read</button>}
          </li>
        ))}
      </ul>
    </div>
  );
}
