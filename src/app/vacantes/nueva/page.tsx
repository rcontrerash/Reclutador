import { crearVacante } from "@/app/actions";

export default function NuevaVacantePage() {
  return (
    <div className="lectura">
      <p className="eyebrow">Nueva vacante</p>
      <h1>Definir perfil del cargo</h1>
      <p className="muted">
        Los requisitos se escriben uno por línea. Los <strong>excluyentes</strong> son obligatorios;
        los <strong>deseables</strong> suman pero no obligan.
      </p>

      <form action={crearVacante} className="card" style={{ marginTop: 20 }}>
        <div className="field">
          <label htmlFor="cargo">Cargo *</label>
          <input id="cargo" name="cargo" required placeholder="Ingeniero Eléctrico Senior" />
        </div>

        <div className="two-col">
          <div className="field">
            <label htmlFor="area">Área</label>
            <input id="area" name="area" placeholder="ENERGÍA" />
          </div>
          <div className="field">
            <label htmlFor="disciplina">Disciplina</label>
            <input id="disciplina" name="disciplina" placeholder="Eléctrica · Protecciones" />
          </div>
        </div>

        <div className="two-col">
          <div className="field">
            <label htmlFor="seniority">Seniority</label>
            <input id="seniority" name="seniority" placeholder="Senior" />
          </div>
          <div className="field">
            <label htmlFor="experienciaMin">Experiencia mínima (años)</label>
            <input id="experienciaMin" name="experienciaMin" type="number" min="0" placeholder="8" />
          </div>
        </div>

        <div className="field">
          <label htmlFor="excluyentes">Requisitos excluyentes (uno por línea)</label>
          <textarea
            id="excluyentes"
            name="excluyentes"
            placeholder={"- ETAP\n- Estudios de cortocircuito\n- Coordinación de protecciones\n- 8 años de experiencia\n- Experiencia en minería\n- Ingeniería de detalle"}
          />
        </div>

        <div className="field">
          <label htmlFor="deseables">Requisitos deseables (uno por línea)</label>
          <textarea id="deseables" name="deseables" placeholder={"- Certificación ETAP\n- Inglés técnico"} />
        </div>

        <div className="two-col">
          <div className="field">
            <label htmlFor="software">Software / herramientas</label>
            <textarea id="software" name="software" placeholder={"ETAP, DIgSILENT, AutoCAD"} style={{ minHeight: 60 }} />
          </div>
          <div className="field">
            <label htmlFor="industrias">Experiencia industrial</label>
            <textarea id="industrias" name="industrias" placeholder={"Minería, transmisión eléctrica"} style={{ minHeight: 60 }} />
          </div>
        </div>

        <div className="two-col">
          <div className="field">
            <label htmlFor="proyecto">Proyecto</label>
            <input id="proyecto" name="proyecto" placeholder="ALUPAR / SE Nueva" />
          </div>
          <div className="field">
            <label htmlFor="modalidad">Modalidad</label>
            <input id="modalidad" name="modalidad" placeholder="Presencial / Híbrido" />
          </div>
        </div>

        <div className="row" style={{ marginTop: 8 }}>
          <button type="submit" className="btn">Crear vacante</button>
          <a href="/vacantes" className="btn ghost">Cancelar</a>
        </div>
      </form>
    </div>
  );
}
