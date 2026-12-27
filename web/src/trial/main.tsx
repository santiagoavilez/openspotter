import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../index.css";
import { LanguageProvider } from "../language";
import { Trial } from "./Trial";

const root = document.getElementById("root");
if (!root) throw new Error("trial/index.html has no #root");
createRoot(root).render(
  <StrictMode>
    <LanguageProvider title={(copy) => copy.trial.title}>
      <Trial />
    </LanguageProvider>
  </StrictMode>,
);
