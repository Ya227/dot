import React from "react";

import { css, Global } from "@emotion/react";

export const GlobalStyles = () => (
  <Global
    styles={css`
      :root {
        --page-gutter: clamp(12px, 3.2vw, 40px);
        --page-spacing: clamp(24px, 4vw, 48px);
        --purple: #7c3aed;
        --purple-dark: #6d28d9;
        --violet: #5b21b6;
        --lavender: #ede9fe;
        --page: #ffffff;
        --surface: #f9fafb;
        --body: #4b5563;
        --muted: #6b7280;
        --ink: #1f2937;
        --success: #10b981;
        --warning: #f59e0b;
        --border: #e5e7eb;
        --shadow: 0 12px 34px rgba(91, 33, 182, 0.09);
      }

      * {
        box-sizing: border-box;
      }

      html {
        scroll-behavior: smooth;
      }

      body {
        margin: 0;
        background: var(--page);
        min-width: 320px;
        color: var(--body);
        font-family: "Inter", sans-serif;
        -webkit-font-smoothing: antialiased;
      }

      button,
      input {
        font: inherit;
      }
      button {
        cursor: pointer;
      }

      @media (max-width: 600px) {
        input:not([type="checkbox"]):not([type="radio"]),
        select,
        textarea {
          font-size: 16px;
        }
      }

      h1,
      h2,
      h3,
      p {
        margin: 0;
      }

      h1,
      h2 {
        color: var(--violet);
        font-family: "Plus Jakarta Sans", sans-serif;
        letter-spacing: -0.035em;
      }

      h3 {
        color: var(--ink);
      }
      svg {
        display: block;
      }
    `}
  />
);
