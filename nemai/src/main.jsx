import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { captureUtm } from "./lib/utm";
import "@fontsource/prompt/thai-400.css";
import "@fontsource/prompt/thai-600.css";
import "./styles/global.css";
import "./styles/motion.css";
import "./styles/editorial.css";

captureUtm();

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>
);