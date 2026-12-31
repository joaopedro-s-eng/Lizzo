"use client";

import { useState } from "react";
import { useUI } from "../../shared/context/workspace";
import { Upload } from "../../shared/ui/fields";
import { Dialog, Footer } from "../../shared/ui/dialog";

export function LogoDialog() {
  const { s, save } = useUI();
  const [logo, setLogo] = useState(s.org.config.logo);
  return (
    <Dialog title="Foto da empresa">
      <form
        className="pos-stack"
        onSubmit={(e) => {
          e.preventDefault();
          save(
            "configure",
            { config: { ...s.org.config, logo } },
            "Foto atualizada.",
          ).catch(() => {});
        }}
      >
        <Upload
          image={logo}
          setImage={setLogo}
          description="Escolher foto ou logo"
        />
        <small>
          JPG, PNG ou WebP de até 4 MB. A imagem também aparece no menu.
        </small>
        <Footer disabled={logo === s.org.config.logo} />
      </form>
    </Dialog>
  );
}
