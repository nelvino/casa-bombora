"use client";

import { useState } from "react";
import type { Project, ProjectStatus } from "@/lib/admin/types";
import {
  CURRENCIES,
  VILLA_TYPES,
  contractPrice,
  convertProjectAmounts,
  currencyOf,
  extraTotal,
  fmtMoney,
  grandTotal,
  monthLabel,
} from "@/lib/admin/calc";
import { fxRate, type FxResult } from "@/lib/admin/fx";
import { Card, Field, Modal, inputCls } from "./ui";

export function OverviewTab({
  project,
  update,
}: {
  project: Project;
  update: (patch: Partial<Project>) => void;
}) {
  const cur = currencyOf(project);
  const fm = (n: number) => fmtMoney(n, cur);
  const isCustomType = !VILLA_TYPES.some((t) => t.value === project.villaType && t.value !== "custom");
  const [pendingCur, setPendingCur] = useState<string | null>(null);
  const [fx, setFx] = useState<FxResult | null>(null);
  const [fxLoading, setFxLoading] = useState(false);

  function askCurrency(to: string) {
    if (to === cur) return;
    setPendingCur(to);
    setFx(null);
    setFxLoading(true);
    fxRate(cur, to)
      .then(setFx)
      .catch(() => setFx(null))
      .finally(() => setFxLoading(false));
  }

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
      <Card title="Project details" className="lg:col-span-2">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Project name">
            <input
              className={inputCls}
              value={project.projectName}
              onChange={(e) => update({ projectName: e.target.value })}
            />
          </Field>
          <Field label="Customer name">
            <input
              className={inputCls}
              value={project.customerName}
              onChange={(e) => update({ customerName: e.target.value })}
              placeholder="e.g. John Smith"
            />
          </Field>
          <Field label="Villas">
            <input
              type="number"
              min={1}
              className={inputCls}
              value={project.villaCount}
              onChange={(e) => update({ villaCount: Math.max(1, +e.target.value || 1) })}
            />
          </Field>
          <Field label="Villa type">
            <select
              className={inputCls}
              value={isCustomType ? "custom" : project.villaType}
              onChange={(e) =>
                update({ villaType: e.target.value === "custom" ? "" : e.target.value })
              }
            >
              {VILLA_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </Field>
          {isCustomType && (
            <Field label="Custom type">
              <input
                className={inputCls}
                value={project.villaType}
                onChange={(e) => update({ villaType: e.target.value })}
                placeholder="e.g. 3 levels · 4 bedrooms"
              />
            </Field>
          )}
          <Field label="Proposal currency">
            <select
              className={inputCls}
              value={cur}
              onChange={(e) => askCurrency(e.target.value)}
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} — {c.label} ({c.symbol})
                </option>
              ))}
            </select>
          </Field>
          <Field label="Start date">
            <input
              type="date"
              className={inputCls}
              value={project.startDate}
              onChange={(e) => update({ startDate: e.target.value })}
            />
          </Field>
          <Field label="Build duration (months)">
            <input
              type="number"
              min={1}
              max={48}
              className={inputCls}
              value={project.buildMonths}
              onChange={(e) => update({ buildMonths: Math.max(1, +e.target.value || 1) })}
            />
          </Field>
          <Field label="Status">
            <select
              className={inputCls}
              value={project.status}
              onChange={(e) => update({ status: e.target.value as ProjectStatus })}
            >
              <option value="draft">Draft</option>
              <option value="active">Active</option>
              <option value="archived">Archived</option>
            </select>
          </Field>
        </div>
      </Card>

      <div className="space-y-5">
        <Card title="Costs">
          <div className="space-y-4">
            <Field label="Land cost (USD)">
              <input
                type="number"
                min={0}
                className={inputCls}
                value={project.landCost || ""}
                onChange={(e) => update({ landCost: +e.target.value || 0 })}
              />
            </Field>
            <Field label="Total build cost (USD)">
              <input
                type="number"
                min={0}
                className={inputCls}
                value={project.buildCost || ""}
                onChange={(e) => update({ buildCost: +e.target.value || 0 })}
              />
            </Field>
          </div>
        </Card>
        <Card>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-gunmetal/60">Contract (land + build)</dt>
              <dd className="font-medium text-gunmetal">{fm(contractPrice(project))}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gunmetal/60">Extra costs</dt>
              <dd className="font-medium text-gunmetal">{fm(extraTotal(project))}</dd>
            </div>
            <div className="flex justify-between border-t border-gunmetal/10 pt-2">
              <dt className="font-medium text-gunmetal">Grand total</dt>
              <dd className="font-serif text-xl text-blue-green">{fm(grandTotal(project))}</dd>
            </div>
            <div className="flex justify-between pt-1 text-xs text-gunmetal/50">
              <dt>Handover</dt>
              <dd>{monthLabel(project.startDate, project.buildMonths)}</dd>
            </div>
          </dl>
        </Card>
      </div>

      <Modal
        open={pendingCur !== null}
        onClose={() => setPendingCur(null)}
        title="Switch proposal currency"
      >
        {pendingCur && (
          <div className="space-y-4">
            <p className="text-sm text-gunmetal/70">
              Switching <strong>{cur}</strong> → <strong>{pendingCur}</strong>. Convert every
              amount (land, build, one-off costs, nightly rate, monthly expenses) at the
              exchange rate, or just relabel the currency and keep the numbers as they are?
            </p>
            <div className="rounded-lg bg-gunmetal/5 px-3 py-2.5 text-sm text-gunmetal">
              {fxLoading && "Checking exchange rate…"}
              {!fxLoading && fx && (
                <>
                  1 {cur} ={" "}
                  <strong>
                    {new Intl.NumberFormat("en-US", { maximumFractionDigits: 4 }).format(fx.rate)}{" "}
                    {pendingCur}
                  </strong>{" "}
                  <span className="text-xs text-gunmetal/50">
                    ({fx.source === "live" ? `live ECB rate · ${fx.date ?? "today"}` : "approximate built-in rate"})
                  </span>
                </>
              )}
              {!fxLoading && !fx &&
                "Couldn't fetch a rate — you can still relabel, or cancel and try again."}
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
              <button
                onClick={() => setPendingCur(null)}
                className="rounded-lg border border-gunmetal/15 px-4 py-2 text-sm text-gunmetal/70 hover:bg-gunmetal/5"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  update({ currency: pendingCur });
                  setPendingCur(null);
                }}
                className="rounded-lg border border-gunmetal/15 px-4 py-2 text-sm text-gunmetal hover:bg-gunmetal/5"
              >
                Relabel only
              </button>
              <button
                disabled={!fx}
                onClick={() => {
                  if (!fx) return;
                  update({
                    ...convertProjectAmounts(project, fx.rate, pendingCur),
                    currency: pendingCur,
                  });
                  setPendingCur(null);
                }}
                className="rounded-lg bg-gunmetal px-4 py-2 text-sm font-medium text-alabaster hover:bg-gunmetal/90 disabled:opacity-50"
              >
                Convert amounts
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
