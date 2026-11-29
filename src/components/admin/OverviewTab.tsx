"use client";

import type { Project, ProjectStatus } from "@/lib/admin/types";
import {
  VILLA_TYPES,
  contractPrice,
  extraTotal,
  fmtMoney,
  grandTotal,
  monthLabel,
} from "@/lib/admin/calc";
import { Card, Field, inputCls } from "./ui";

export function OverviewTab({
  project,
  update,
}: {
  project: Project;
  update: (patch: Partial<Project>) => void;
}) {
  const isCustomType = !VILLA_TYPES.some((t) => t.value === project.villaType && t.value !== "custom");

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
              <dd className="font-medium text-gunmetal">{fmtMoney(contractPrice(project))}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gunmetal/60">Extra costs</dt>
              <dd className="font-medium text-gunmetal">{fmtMoney(extraTotal(project))}</dd>
            </div>
            <div className="flex justify-between border-t border-gunmetal/10 pt-2">
              <dt className="font-medium text-gunmetal">Grand total</dt>
              <dd className="font-serif text-xl text-blue-green">{fmtMoney(grandTotal(project))}</dd>
            </div>
            <div className="flex justify-between pt-1 text-xs text-gunmetal/50">
              <dt>Handover</dt>
              <dd>{monthLabel(project.startDate, project.buildMonths)}</dd>
            </div>
          </dl>
        </Card>
      </div>
    </div>
  );
}
