"use client";

import { useState } from "react";
import { Layouts } from "./layouts";
import { Security } from "../team/security";

export function PersonalSettings() {
  const [tab, pick] = useState("layout");
  return (
    <>
      <h1>Configurações</h1>
      <div className="tab-buttons">
        <button
          className={tab === "layout" ? "selected" : ""}
          onClick={() => pick("layout")}
        >
          Personalização
        </button>
        <button
          className={tab === "password" ? "selected" : ""}
          onClick={() => pick("password")}
        >
          Segurança
        </button>
      </div>
      {tab === "layout" ? <Layouts /> : <Security operator />}
    </>
  );
}
