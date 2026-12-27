import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../index.css";
import { LanguageProvider } from "../language";
import { ReviewApp } from "./ReviewApp";

const root = document.getElementById("root");
if (!root) throw new Error("review/index.html has no #root");
createRoot(root).render(
  <StrictMode>
    <LanguageProvider title={(copy) => copy.review.title}>
      <ReviewApp />
    </LanguageProvider>
  </StrictMode>,
);
