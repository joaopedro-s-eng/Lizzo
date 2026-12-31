import { UserRound, ArrowRight } from "lucide-react";
import { validCpf } from "@lizzo/domain/sales/cart";
type Props = {
  cpf: string;
  setCpf: (value: string) => void;
  warn: (message: string) => void;
  done: (mask: string) => void;
};

export function CpfStep({ cpf, setCpf, warn, done }: Props) {
  return (
    <form
      className="fd-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (!validCpf(cpf)) return warn("Confira os 11 dígitos do CPF.");
        done("***.***.***-" + cpf.replace(/\D/g, "").slice(-2));
      }}
    >
      <div className="fd-intro">
        <UserRound />
        <h2>CPF no comprovante</h2>
        <p>
          Opcional. Só os dois últimos dígitos aparecem no comprovante não
          fiscal. O CPF não é enviado nem salvo.
        </p>
      </div>
      <label>
        CPF
        <input
          data-initial
          autoComplete="off"
          inputMode="numeric"
          maxLength={14}
          placeholder="000.000.000-00"
          value={cpf}
          onChange={(e) => setCpf(e.target.value)}
        />
      </label>
      <button className="primary" type="submit">
        Confirmar CPF
        <ArrowRight />
      </button>
      <button
        type="button"
        className="outline"
        onClick={() => {
          done("");
        }}
      >
        Continuar sem CPF
      </button>
    </form>
  );
}
