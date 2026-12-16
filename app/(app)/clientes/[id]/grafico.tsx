"use client";

import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type Ponto = { data: string; investimento: number; leads: number; cpl: number | null };

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export function Grafico30Dias({ serie }: { serie: Ponto[] }) {
  if (!serie.length) return <p className="py-10 text-center text-sm text-zinc-500">Sem dados nos últimos 30 dias.</p>;
  const dados = serie.map((p) => ({ ...p, dia: `${p.data.slice(8, 10)}/${p.data.slice(5, 7)}` }));
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer>
        <ComposedChart data={dados} margin={{ left: 4, right: 4, top: 8 }}>
          <CartesianGrid stroke="rgba(255,255,255,.05)" vertical={false} />
          <XAxis dataKey="dia" tick={{ fill: "#a1a1aa", fontSize: 11 }} tickLine={false} axisLine={false} />
          <YAxis yAxisId="r" tick={{ fill: "#a1a1aa", fontSize: 11 }} tickLine={false} axisLine={false} width={48} />
          <YAxis
            yAxisId="l"
            orientation="right"
            tick={{ fill: "#a1a1aa", fontSize: 11 }}
            tickLine={false}
            axisLine={false}
            width={28}
          />
          <Tooltip
            contentStyle={{ background: "#0f0f11", border: "1px solid rgba(201,161,62,.3)", borderRadius: 8 }}
            formatter={(v, nome) =>
              nome === "Leads" ? [String(v), nome] : [typeof v === "number" ? brl(v) : "—", String(nome)]
            }
          />
          <Bar
            yAxisId="r"
            dataKey="investimento"
            name="Investimento"
            fill="rgba(201,161,62,.35)"
            radius={[3, 3, 0, 0]}
          />
          <Line yAxisId="l" dataKey="leads" name="Leads" stroke="#34d399" strokeWidth={2} dot={false} />
          <Line
            yAxisId="r"
            dataKey="cpl"
            name="Custo por lead"
            stroke="#f7ebc4"
            strokeWidth={1.5}
            strokeDasharray="4 3"
            dot={false}
            connectNulls
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
