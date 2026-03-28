"use client";

import { useEffect, useMemo, useState } from "react";

type Message = { role: "bot" | "user"; content: string };

type OilForm = {
  patente: string;
  marca: string;
  modelo: string;
  anio: string;
  motor: string;
  kilometraje: string;
  combustible: string;
  nombre: string;
  telefono: string;
};

const initialForm: OilForm = {
  patente: "",
  marca: "",
  modelo: "",
  anio: "",
  motor: "",
  kilometraje: "",
  combustible: "",
  nombre: "",
  telefono: "",
};

const serviceButtons = [
  "Cambio de aceite",
  "Mantención",
  "Frenos",
  "Diagnóstico",
];

export default function HomePage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [step, setStep] = useState("start");
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState<OilForm>(initialForm);

  const businessName = process.env.NEXT_PUBLIC_BUSINESS_NAME || "Taller Mecánico";
  const businessCity = process.env.NEXT_PUBLIC_BUSINESS_CITY || "Chile";
  const whatsapp = process.env.NEXT_PUBLIC_WHATSAPP || "";
  const reviews = process.env.NEXT_PUBLIC_GOOGLE_REVIEWS_URL || "#";

  const waLink = useMemo(() => (whatsapp ? `https://wa.me/${whatsapp}` : "#"), [whatsapp]);

  useEffect(() => {
    const boot = async () => {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ step: "start" }),
      });
      const data = await res.json();
      setMessages([{ role: "bot", content: data.reply }]);
      setStep(data.next);
    };
    void boot();
  }, []);

  const sendServiceSelection = async (service: string) => {
    setMessages((m) => [...m, { role: "user", content: service }]);

    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ step, message: service }),
    });

    const data = await res.json();
    setMessages((m) => [...m, { role: "bot", content: data.reply }]);
    setStep(data.next);
    setShowForm(Boolean(data.form));
  };

  const sendMessage = async () => {
    if (!input.trim()) return;
    const current = input;
    setMessages((m) => [...m, { role: "user", content: current }]);
    setInput("");

    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ step, message: current }),
    });
    const data = await res.json();
    setMessages((m) => [...m, { role: "bot", content: data.reply }]);
    setStep(data.next);
    setShowForm(Boolean(data.form));
  };

  const submitForm = async () => {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ step: "submit_oil_form", formData }),
    });
    const data = await res.json();
    setMessages((m) => [...m, { role: "bot", content: data.reply }]);
    setStep(data.next);
    setShowForm(false);
  };

  return (
    <main className="page">
      <section className="hero">
        <div>
          <div className="card">
            <div className="badge">Servicio mecánico con apoyo IA · {businessCity}</div>
            <h1>{businessName}</h1>
            <p>
              Diagnóstico claro, atención cercana y recomendación guiada para
              servicios como cambio de aceite, mantención, frenos y revisión general.
            </p>
            <div className="ctaRow">
              <a className="btn" href={waLink} target="_blank" rel="noreferrer">WhatsApp</a>
              <a className="btn secondary" href={reviews} target="_blank" rel="noreferrer">Ver reseñas</a>
            </div>
          </div>
        </div>

        <div className="card chatBox">
          <strong>Asistente del taller</strong>

          <div className="serviceButtons">
            {serviceButtons.map((service) => (
              <button
                key={service}
                className="serviceQuickBtn"
                onClick={() => void sendServiceSelection(service)}
              >
                {service}
              </button>
            ))}
          </div>

          <div className="messages">
            {messages.map((m, i) => (
              <div key={i} className={`msg ${m.role}`}>{m.content}</div>
            ))}

            {showForm && (
              <div className="formCard">
                <div className="small" style={{ marginBottom: 10 }}>
                  Complete los datos para recomendar aceite y filtro.
                </div>

                <div className="formGrid">
                  <input className="textInput" placeholder="Nombre" value={formData.nombre} onChange={(e) => setFormData({ ...formData, nombre: e.target.value })} />
                  <input className="textInput" placeholder="Teléfono" value={formData.telefono} onChange={(e) => setFormData({ ...formData, telefono: e.target.value })} />
                  <input className="textInput" placeholder="Patente" value={formData.patente} onChange={(e) => setFormData({ ...formData, patente: e.target.value })} />
                  <input className="textInput" placeholder="Marca" value={formData.marca} onChange={(e) => setFormData({ ...formData, marca: e.target.value })} />
                  <input className="textInput" placeholder="Modelo" value={formData.modelo} onChange={(e) => setFormData({ ...formData, modelo: e.target.value })} />
                  <input className="textInput" placeholder="Año" value={formData.anio} onChange={(e) => setFormData({ ...formData, anio: e.target.value })} />
                  <input className="textInput" placeholder="Motor" value={formData.motor} onChange={(e) => setFormData({ ...formData, motor: e.target.value })} />
                  <input className="textInput" placeholder="Kilometraje" value={formData.kilometraje} onChange={(e) => setFormData({ ...formData, kilometraje: e.target.value })} />
                  <input className="textInput full" placeholder="Combustible" value={formData.combustible} onChange={(e) => setFormData({ ...formData, combustible: e.target.value })} />
                </div>

                <div className="ctaRow">
                  <button className="sendBtn" onClick={() => void submitForm()}>Enviar datos</button>
                </div>
              </div>
            )}
          </div>

          <div className="inputRow">
            <input
              className="textInput"
              placeholder="Escriba aquí..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void sendMessage();
              }}
            />
            <button className="sendBtn" onClick={() => void sendMessage()}>Enviar</button>
          </div>
        </div>
      </section>
    </main>
  );
}
