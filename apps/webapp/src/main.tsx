import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";

// ✅ Подключаем глобальные стили (тёмная тема и оформление)
import "./styles/index.css";

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
