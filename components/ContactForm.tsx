"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  SERVICIOS, LIMITS,
  normalizeContact, validateContact, whatsappUrl, whatsappFallbackText,
  type ContactErrors, type ContactField, type ContactInput, type ServicioId,
} from "@/lib/contact";
import WhatsAppIcon from "@/components/WhatsAppIcon";

type Status = "idle" | "sending" | "sent" | "error" | "no-config";

/** Con dos barras de señal, 20 s es un límite razonable antes de ofrecer WhatsApp. */
const TIMEOUT_MS = 20000;

const FIELD_ORDER: ContactField[] = ["nombre", "negocio", "servicio", "mensaje", "contacto", "sitio", "comuna", "rubro"];

type Props = {
  servicio: ServicioId | null;
  onServicioChange: (servicio: ServicioId | null) => void;
};

export default function ContactForm({ servicio, onServicioChange }: Props) {
  const formRef = useRef<HTMLFormElement>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [errors, setErrors] = useState<ContactErrors>({});
  const [lastInput, setLastInput] = useState<Partial<ContactInput>>({});
  const [sentName, setSentName] = useState("");
  // Marca de tiempo antispam: se fija al montar, no en el render del servidor.
  const [shownAt, setShownAt] = useState<number | null>(null);

  useEffect(() => { setShownAt(Date.now()); }, []);

  const focusFirstError = (errs: ContactErrors) => {
    const first = FIELD_ORDER.find((field) => errs[field]);
    if (first) formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
  };

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === "sending") return;
    const raw = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    const input = normalizeContact(raw);
    setLastInput(input);

    const errs = validateContact(input);
    setErrors(errs);
    if (Object.keys(errs).length) { focusFirstError(errs); return; }

    setStatus("sending");
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const response = await fetch("/api/contacto", {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify(raw),
        signal: controller.signal,
      });
      const data = (await response.json().catch(() => ({}))) as { ok?: boolean; code?: string; errors?: ContactErrors };
      if (response.ok && data.ok) {
        setSentName(input.nombre.split(/\s+/)[0] ?? "");
        setStatus("sent");
        formRef.current?.reset();
        onServicioChange(null);
      } else if (response.status === 422 && data.errors) {
        setErrors(data.errors);
        setStatus("idle");
        focusFirstError(data.errors);
      } else {
        setStatus(data.code === "no-config" ? "no-config" : "error");
      }
    } catch {
      setStatus("error");
    } finally {
      window.clearTimeout(timer);
    }
  }

  const describedBy = (field: ContactField, hint?: boolean) =>
    [hint ? `${field}-hint` : "", errors[field] ? `${field}-error` : ""].filter(Boolean).join(" ") || undefined;

  const fieldProps = (field: ContactField, hint = false) => ({
    id: `contacto-${field}`,
    name: field,
    "aria-invalid": errors[field] ? true : undefined,
    "aria-describedby": describedBy(field, hint),
    onInput: () => errors[field] && setErrors((current) => ({ ...current, [field]: undefined })),
  });

  if (status === "sent") {
    return (
      <div className="form-done" role="status" aria-live="polite">
        <p className="section-label">mensaje enviado</p>
        <p className="form-done-title">Listo{sentName ? `, ${sentName}` : ""}.</p>
        <p>Te respondemos en menos de 24 horas, por el correo o teléfono que dejaste.</p>
        <button className="text-link" type="button" onClick={() => setStatus("idle")}>
          Enviar otro mensaje<i aria-hidden="true">↺</i>
        </button>
      </div>
    );
  }

  const failed = status === "error" || status === "no-config";

  return (
    <form ref={formRef} id="contacto-form" className="contact-form letter" action="/api/contacto" method="post" noValidate onSubmit={onSubmit}>
      {/* Una carta para completar, no una planilla: la misma voz y la misma
          tipografía del resto del sitio. Cada blanco tiene su etiqueta para
          lectores de pantalla. */}
      <p className="letter-head"><span>tu mensaje</span><span>respondemos en menos de 24 h</span></p>

      <p className="letter-line">
        Hola, soy{" "}
        <label className="sr-only" htmlFor="contacto-nombre">Tu nombre</label>
        <input {...fieldProps("nombre")} className="blank" type="text" autoComplete="name" maxLength={LIMITS.nombre.max} placeholder="tu nombre" size={10} required />
        <span className="letter-opt">
          {" "}de{" "}
          <label className="sr-only" htmlFor="contacto-negocio">Tu negocio (opcional)</label>
          <input {...fieldProps("negocio")} className="blank" type="text" autoComplete="organization" maxLength={LIMITS.negocio.max} placeholder="tu negocio" size={11} />
        </span>
        . Me interesa:
      </p>

      <fieldset className="chips" aria-describedby={describedBy("servicio")}>
        <legend className="sr-only">Qué te interesa</legend>
        {SERVICIOS.map((s, index) => (
          <label key={s.id} className={servicio === s.id ? "chip is-on" : "chip"}>
            <input
              type="radio"
              name="servicio"
              value={s.id}
              id={index === 0 ? "contacto-servicio" : undefined}
              checked={servicio === s.id}
              onChange={() => { onServicioChange(s.id); if (errors.servicio) setErrors((c) => ({ ...c, servicio: undefined })); }}
            />
            <span>{s.label}</span>
          </label>
        ))}
      </fieldset>

      <p className="letter-line letter-message">
        <label htmlFor="contacto-mensaje">Les cuento:</label>
        <textarea {...fieldProps("mensaje")} className="blank" rows={2} maxLength={LIMITS.mensaje.max} placeholder="tengo un hostal en Puyuhuapi y quiero recibir reservas online…" required />
      </p>

      <p className="letter-line">
        Escríbanme a{" "}
        <label className="sr-only" htmlFor="contacto-contacto">Tu correo o WhatsApp</label>
        <input {...fieldProps("contacto")} className="blank" type="text" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} maxLength={LIMITS.contacto.max} placeholder="correo o WhatsApp" size={15} required />
        .
      </p>

      {Object.values(errors).some(Boolean) && (
        <ul className="letter-errors">
          {FIELD_ORDER.filter((f) => errors[f]).map((f) => (
            <li key={f} id={`${f}-error`}>{errors[f]}</li>
          ))}
        </ul>
      )}

      {/* Honeypot: fuera de la vista y del tabulador. Las personas no lo llenan. */}
      <div className="hp" aria-hidden="true">
        <label htmlFor="contacto-website">No llenar este campo</label>
        <input id="contacto-website" name="website" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
      </div>
      <input type="hidden" name="t" value={shownAt ?? ""} readOnly />

      <div className="form-actions letter-actions">
        <button className="letter-send" type="submit" disabled={status === "sending"} aria-busy={status === "sending"}>
          <span>{status === "sending" ? "Enviando…" : "Enviar"}</span><i aria-hidden="true">→</i>
        </button>
        <p className="form-note">Tus datos solo se usan para responderte.</p>
      </div>

      <div className="form-status" role="status" aria-live="polite">
        {status === "sending" && <p>Enviando tu mensaje… si la señal está lenta, puede tardar unos segundos.</p>}
        {failed && (
          <div className="form-error">
            <p>
              {status === "no-config"
                ? "El formulario todavía no está conectado al correo. Escríbenos por WhatsApp, es lo más rápido: tu mensaje ya va escrito."
                : "No pudimos enviar el mensaje. Escríbenos por WhatsApp, es lo más rápido: tu mensaje ya va escrito."}
            </p>
            <a className="btn btn-wa" href={whatsappUrl(whatsappFallbackText(lastInput))} target="_blank" rel="noopener">
              <WhatsAppIcon size={20} />Enviar por WhatsApp<i aria-hidden="true">↗</i>
            </a>
          </div>
        )}
      </div>
    </form>
  );
}
