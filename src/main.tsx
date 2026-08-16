import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Session } from "./game/session";
import { App } from "./App";
import "./styles.css";

const session = new Session();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App session={session} />
  </StrictMode>,
);
