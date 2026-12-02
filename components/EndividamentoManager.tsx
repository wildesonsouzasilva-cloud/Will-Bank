"use client";

import React, { useState } from "react";
import { DebtRecord, Expense, FamilyMember } from "@/lib/types";
import {
  formatCurrency,
  formatDate,
  addMonthsIso,
  formatMonthYearPt,
  buildDebtSchedule,
  isEndividamentoDebt,
  isEndividamentoExpense,
  getDebtRemainingAmount,
  ENDIVIDAMENTO_CATEGORY,
} from "@/lib/utils";
import {
  AlertTriangle,
  Plus,
  Trash2,
  Check,
  CheckCircle2,
  Layers,
  Calendar,
  ChevronDown,
  ChevronUp,
  ShieldAlert,
  Clock,
} from "lucide-react";

interface EndividamentoManagerProps {
  debts: DebtRecord[];
  expenses: Expense[];
  familyMembers: FamilyMember[];
  referenceMonth?: string;
  onAddDebt: (debt: DebtRecord) => void;
  onPayDebtInstallment: (id: string) => void;
  onSettleDebt: (id: string) => void;
  onDeleteDebt: (id: string) => void;
  onToggleExpenseStatus?: (id: string) => void;
  onDeleteExpense?: (id: string) => void;
}

const ENDIVIDAMENTO_SUBTYPES: DebtRecord["category"][] = [
  "Endividamento",
  "Empréstimo",
  "Fatura de Cartão Atrasada",
  "Financiamento",
  "Boleto / Conta Atrasada",
  "Acordo / Renegociação",
  "Outro",
];

export default function EndividamentoManager({
  debts,
  expenses,
  familyMembers,
  referenceMonth,
  onAddDebt,
  onPayDebtInstallment,
  onSettleDebt,
  onDeleteDebt,
  onToggleExpenseStatus,
  onDeleteExpense,
}: EndividamentoManagerProps) {
  const [selectedMember, setSelectedMember] = useState<string>("all");
  const [viewFilter, setViewFilter] = useState<"active" | "overdue" | "installment" | "paid">("active");
  const [expandedScheduleId, setExpandedScheduleId] = useState<string | null>(null);

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [debtMode, setDebtMode] = useState<"overdue" | "installment">("overdue");
  const [title, setTitle] = useState("");
  const [creditor, setCreditor] = useState("");
  const [category, setCategory] = useState<DebtRecord["category"]>(ENDIVIDAMENTO_CATEGORY);
  const [totalAmount, setTotalAmount] = useState("");
  const [originalAmount, setOriginalAmount] = useState("");
  const [totalInstallments, setTotalInstallments] = useState("1");
  const [paidInstallments, setPaidInstallments] = useState("0");
  const [installmentAmount, setInstallmentAmount] = useState("");
  const [dueDate, setDueDate] = useState(`${referenceMonth || "2026-11"}-15`);
  const [daysOverdue, setDaysOverdue] = useState("");
  const [interestRate, setInterestRate] = useState("");
  const [memberId, setMemberId] = useState(familyMembers[0]?.id || "");
  const [notes, setNotes] = useState("");

  const openModal = (mode: "overdue" | "installment" = "overdue") => {
    setDebtMode(mode);
    setTitle("");
    setCreditor("");
    setCategory(ENDIVIDAMENTO_CATEGORY);
    setTotalAmount("");
    setOriginalAmount("");
    setTotalInstallments(mode === "overdue" ? "1" : "10");
    setPaidInstallments("0");
    setInstallmentAmount("");
    setDueDate(`${referenceMonth || "2026-11"}-15`);
    setDaysOverdue("");
    setInterestRate("");
    setMemberId(familyMembers[0]?.id || "");
    setNotes("");
    setShowModal(true);
  };

  const handleTotalChange = (val: string) => {
    setTotalAmount(val);
    const numTotal = parseFloat(val);
    const numInst = parseInt(totalInstallments, 10);
    if (!isNaN(numTotal) && Number.isFinite(numInst) && numInst > 0) {
      setInstallmentAmount((numTotal / numInst).toFixed(2));
    }
  };

  const handleInstallmentsCountChange = (val: string) => {
    setTotalInstallments(val);
    const numInst = parseInt(val, 10);
    if (!Number.isFinite(numInst) || numInst <= 0) return;
    const numTotal = parseFloat(totalAmount);
    const numPerInst = parseFloat(installmentAmount);
    if (!isNaN(numTotal) && numTotal > 0) {
      setInstallmentAmount((numTotal / numInst).toFixed(2));
    } else if (!isNaN(numPerInst) && numPerInst > 0) {
      setTotalAmount((numPerInst * numInst).toFixed(2));
    }
  };

  const handleInstallmentAmountChange = (val: string) => {
    setInstallmentAmount(val);
    const numPerInst = parseFloat(val);
    const numInst = parseInt(totalInstallments, 10);
    if (!isNaN(numPerInst) && Number.isFinite(numInst) && numInst > 0) {
      setTotalAmount((numPerInst * numInst).toFixed(2));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedTotal = parseFloat(totalAmount) || 0;
    if (!title.trim() || !creditor.trim() || parsedTotal <= 0) return;

    const instCount =
      debtMode === "installment"
        ? Math.max(2, parseInt(totalInstallments, 10) || 2)
        : Math.max(1, parseInt(totalInstallments, 10) || 1);
    const paidCount = Math.min(instCount - 1, Math.max(0, parseInt(paidInstallments, 10) || 0));
    const perInst = parseFloat(installmentAmount) || parsedTotal / instCount;

    // Parcelados criados na área de Endividamento usam sempre a categoria Endividamento
    // para permanecerem isolados das despesas do mês.
    const effectiveCategory: DebtRecord["category"] =
      debtMode === "installment" ? ENDIVIDAMENTO_CATEGORY : category;

    const newDebt: DebtRecord = {
      id: `debt-${Date.now()}`,
      title: title.trim(),
      creditor: creditor.trim(),
      debtMode,
      category: effectiveCategory,
      totalAmount: parsedTotal,
      originalAmount: originalAmount ? parseFloat(originalAmount) : undefined,
      installmentAmount: perInst,
      totalInstallments: instCount,
      paidInstallments: paidCount,
      dueDate,
      daysOverdue: debtMode === "overdue" && daysOverdue ? parseInt(daysOverdue, 10) : undefined,
      interestRate: interestRate ? parseFloat(interestRate) : undefined,
      memberId: memberId || familyMembers[0]?.id || "",
      status: debtMode === "overdue" ? "overdue" : "active",
      notes: notes.trim() || undefined,
    };

    onAddDebt(newDebt);
    setShowModal(false);
  };

  // Somente registros de Endividamento (nunca misturados com dívidas/despesas do mês)
  const indebtednessDebts = debts.filter(
    (d) => isEndividamentoDebt(d) && (selectedMember === "all" || d.memberId === selectedMember)
  );
  const indebtednessExpenses = expenses.filter(
    (e) => isEndividamentoExpense(e) && (selectedMember === "all" || e.memberId === selectedMember)
  );

  const activeDebts = indebtednessDebts.filter((d) => d.status !== "paid");
  const paidDebts = indebtednessDebts.filter((d) => d.status === "paid");

  const activeOverdueDebts = activeDebts.filter((d) => d.debtMode === "overdue");
  const activeInstallmentDebts = activeDebts.filter((d) => d.debtMode === "installment");

  const activeIndebtednessExpenses = indebtednessExpenses.filter((e) => e.status !== "paid");
  const paidIndebtednessExpenses = indebtednessExpenses.filter((e) => e.status === "paid");

  const totalOverdueAmount = activeOverdueDebts.reduce(
    (acc, d) => acc + getDebtRemainingAmount(d),
    0
  );
  const totalInstallmentIndebtedness = activeInstallmentDebts.reduce(
    (acc, d) => acc + getDebtRemainingAmount(d),
    0
  );
  const totalExpenseIndebtedness = activeIndebtednessExpenses.reduce(
    (acc, e) => acc + e.amount,
    0
  );
  const totalOpenIndebtedness =
    totalOverdueAmount + totalInstallmentIndebtedness + totalExpenseIndebtedness;

  const displayedDebts =
    viewFilter === "paid"
      ? paidDebts
      : viewFilter === "overdue"
        ? activeOverdueDebts
        : viewFilter === "installment"
          ? activeInstallmentDebts
          : activeDebts;

  const displayedExpenses =
    viewFilter === "paid"
      ? paidIndebtednessExpenses
      : viewFilter === "active"
        ? activeIndebtednessExpenses
        : [];

  const modalInstCount = Math.min(360, Math.max(2, parseInt(totalInstallments, 10) || 0));
  const modalPaidCount = Math.min(
    modalInstCount - 1,
    Math.max(0, parseInt(paidInstallments, 10) || 0)
  );
  const modalPerInst =
    parseFloat(installmentAmount) ||
    ((parseFloat(totalAmount) || 0) > 0 && modalInstCount > 0
      ? (parseFloat(totalAmount) || 0) / modalInstCount
      : 0);
  const modalPreviewItems =
    debtMode === "installment" && (parseInt(totalInstallments, 10) || 0) >= 2 && modalPerInst > 0
      ? Array.from({ length: modalInstCount - modalPaidCount }, (_, idx) => {
          const installmentNumber = modalPaidCount + idx + 1;
          const itemDate = addMonthsIso(dueDate, idx);
          return {
            installmentNumber,
            dueDate: itemDate,
            label: formatMonthYearPt(itemDate, true),
            amount: modalPerInst,
          };
        })
      : [];

  return (
    <div className="space-y-6">
      {/* Cabeçalho exclusivo de Endividamento */}
      <div className="bg-white p-6 rounded-2xl border border-rose-200 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="p-2.5 rounded-xl bg-rose-100 text-rose-600">
              <ShieldAlert className="w-5 h-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-bold text-slate-900 text-lg">
                  Categoria Endividamento (Separada do Mês)
                </h3>
                <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                  Fora das Despesas Totais
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Registre e acompanhe dívidas acumuladas, atrasos, empréstimos e acordos de
                renegociação sem misturar com os gastos e contas do mês.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => openModal("overdue")}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-rose-600 text-white rounded-xl text-xs sm:text-sm font-semibold hover:bg-rose-700 transition-colors shadow-xs"
            >
              <Plus className="w-4 h-4" />
              Lançar Endividamento
            </button>
            <button
              type="button"
              onClick={() => openModal("installment")}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 text-white rounded-xl text-xs sm:text-sm font-semibold hover:bg-slate-800 transition-colors shadow-xs"
            >
              <Layers className="w-4 h-4" />
              Acordo Parcelado
            </button>
          </div>
        </div>

        {/* Filtros */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs">
            {[
              { id: "active", label: `Em Aberto (${activeDebts.length + activeIndebtednessExpenses.length})` },
              { id: "overdue", label: `Em Atraso (${activeOverdueDebts.length})` },
              { id: "installment", label: `Acordos Parcelados (${activeInstallmentDebts.length})` },
              { id: "paid", label: `Quitados (${paidDebts.length + paidIndebtednessExpenses.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setViewFilter(tab.id as typeof viewFilter)}
                className={`px-3 py-1.5 rounded-lg font-medium transition-colors ${
                  viewFilter === tab.id
                    ? "bg-white text-slate-900 shadow-xs font-semibold"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <select
            value={selectedMember}
            onChange={(e) => setSelectedMember(e.target.value)}
            className="px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-700 outline-none focus:ring-2 focus:ring-rose-500"
          >
            <option value="all">Todos os Membros</option>
            {familyMembers.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Cards de Resumo de Endividamento */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-gradient-to-br from-rose-600 to-rose-700 text-white p-5 rounded-2xl shadow-sm">
          <div className="flex items-center justify-between opacity-90 text-xs font-semibold uppercase tracking-wider">
            <span>Endividamento em Aberto</span>
            <ShieldAlert className="w-5 h-5 text-rose-200" />
          </div>
          <div className="mt-3">
            <h4 className="text-2xl font-extrabold tracking-tight">
              {formatCurrency(totalOpenIndebtedness)}
            </h4>
            <p className="text-xs text-rose-100 mt-1">
              {activeDebts.length + activeIndebtednessExpenses.length} pendência(s) isolada(s) do mês
            </p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-rose-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-rose-700 uppercase tracking-wider">
              Em Atraso / Juros
            </span>
            <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <h4 className="text-2xl font-bold text-slate-900 tracking-tight">
              {formatCurrency(totalOverdueAmount)}
            </h4>
            <p className="text-xs text-slate-500 mt-1">
              {activeOverdueDebts.length}{" "}
              {activeOverdueDebts.length === 1 ? "dívida em atraso" : "dívidas em atraso"}
            </p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
              Acordos & Categoria Endividamento
            </span>
            <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center">
              <Layers className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <h4 className="text-2xl font-bold text-slate-900 tracking-tight">
              {formatCurrency(totalInstallmentIndebtedness + totalExpenseIndebtedness)}
            </h4>
            <p className="text-xs text-slate-500 mt-1">
              {activeInstallmentDebts.length} acordo(s) + {activeIndebtednessExpenses.length} lançamento(s)
            </p>
          </div>
        </div>
      </div>

      {/* Lista de Dívidas em Endividamento */}
      <div className="bg-white rounded-2xl border border-rose-200 shadow-xs overflow-hidden">
        <div className="p-5 border-b border-rose-100 bg-rose-50/40 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="font-bold text-slate-900 text-base flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600" />
              Registros de Endividamento
            </h4>
            <p className="text-xs text-slate-500">
              Tudo que foi lançado como endividamento permanece separado das dívidas do mês
            </p>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 bg-rose-100 text-rose-700 rounded-full">
            {displayedDebts.length} registro(s)
          </span>
        </div>

        {displayedDebts.length === 0 ? (
          <div className="p-8 text-center text-slate-400 text-sm">
            <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
            Nenhum registro de endividamento encontrado neste filtro.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-5">
            {displayedDebts.map((debt) => {
              const member = familyMembers.find((m) => m.id === debt.memberId);
              const remaining = getDebtRemainingAmount(debt);
              const isInstallment = debt.debtMode === "installment";
              const progress = (debt.paidInstallments / (debt.totalInstallments || 1)) * 100;
              const nextInstallmentNumber = debt.paidInstallments + 1;

              return (
                <div
                  key={debt.id}
                  className={`p-4 rounded-xl border flex flex-col justify-between space-y-3 ${
                    debt.status === "paid"
                      ? "border-emerald-200 bg-emerald-50/20"
                      : "border-rose-200 bg-rose-50/20"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">
                          {debt.category}
                        </span>
                        {debt.debtMode === "overdue" && debt.status !== "paid" && (
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                            {debt.daysOverdue ? `${debt.daysOverdue} dias em atraso` : "Em atraso"}
                          </span>
                        )}
                        {isInstallment && (
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-200 text-slate-700">
                            Parcela {Math.min(debt.totalInstallments, nextInstallmentNumber)}/
                            {debt.totalInstallments}
                          </span>
                        )}
                      </div>
                      <h5 className="font-bold text-slate-900 text-base">{debt.title}</h5>
                      <p className="text-xs text-slate-500">
                        Credor: <strong className="text-slate-700">{debt.creditor}</strong> &bull; Venc.:{" "}
                        {formatDate(debt.dueDate)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteDebt(debt.id)}
                      className="p-1 text-slate-400 hover:text-rose-600 rounded-lg transition-colors"
                      title="Excluir registro"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-rose-100 text-xs">
                    <div>
                      <span className="text-slate-500 block">
                        {debt.status === "paid" ? "Valor Quitado" : isInstallment ? "Saldo Restante" : "Valor Atualizado"}
                      </span>
                      <span
                        className={`text-lg font-extrabold ${
                          debt.status === "paid" ? "text-emerald-600" : "text-rose-600"
                        }`}
                      >
                        {formatCurrency(debt.status === "paid" ? debt.totalAmount : remaining)}
                      </span>
                      {debt.originalAmount && debt.originalAmount > 0 && (
                        <span className="block text-[11px] text-slate-400">
                          Original: {formatCurrency(debt.originalAmount)}
                        </span>
                      )}
                    </div>
                    <div className="text-right">
                      <span className="text-slate-500 block">Responsável</span>
                      <span className="font-medium text-slate-800">
                        {member?.avatar || "👤"} {member?.name || "Família"}
                      </span>
                      {debt.interestRate ? (
                        <span className="block text-[11px] text-rose-600">
                          Juros: {debt.interestRate}% a.m.
                        </span>
                      ) : null}
                      {isInstallment && debt.status !== "paid" && (
                        <span className="block text-[11px] text-slate-500">
                          Parcela: {formatCurrency(debt.installmentAmount)}
                        </span>
                      )}
                    </div>
                  </div>

                  {isInstallment && (
                    <div className="space-y-1.5">
                      <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
                        <div
                          className="h-2 rounded-full bg-rose-600 transition-all"
                          style={{ width: `${Math.min(progress, 100)}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-[11px] text-slate-500">
                        <span>
                          {debt.paidInstallments} de {debt.totalInstallments} pagas ({progress.toFixed(0)}%)
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setExpandedScheduleId((prev) => (prev === debt.id ? null : debt.id))
                        }
                        className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 transition-colors"
                      >
                        <span className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-rose-600" />
                          Ver parcelas do acordo ({debt.totalInstallments}x)
                        </span>
                        {expandedScheduleId === debt.id ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>

                      {expandedScheduleId === debt.id && (
                        <div className="max-h-40 overflow-y-auto bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
                          {buildDebtSchedule(debt).map((item) => (
                            <div
                              key={item.installmentNumber}
                              className={`px-3 py-2 flex items-center justify-between text-[11px] ${
                                item.isNext ? "bg-rose-50/70 font-semibold" : ""
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                <span
                                  className={`px-1.5 py-0.5 rounded font-bold ${
                                    item.isPaid
                                      ? "bg-emerald-100 text-emerald-700"
                                      : item.isNext
                                        ? "bg-rose-600 text-white"
                                        : "bg-slate-100 text-slate-600"
                                  }`}
                                >
                                  {item.installmentNumber}/{debt.totalInstallments}
                                </span>
                                <span className={item.isPaid ? "line-through text-slate-400" : "text-slate-800"}>
                                  {formatMonthYearPt(item.dueDate, true)} &bull; {formatDate(item.dueDate)}
                                </span>
                              </div>
                              <span className={item.isPaid ? "text-emerald-600 font-medium" : "text-slate-900 font-semibold"}>
                                {item.isPaid ? "Paga" : formatCurrency(item.amount)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {debt.notes && (
                    <p className="text-xs text-slate-500 bg-white p-2 rounded-lg border border-slate-100">
                      {debt.notes}
                    </p>
                  )}

                  {debt.status !== "paid" && (
                    <div className="flex gap-2 pt-1">
                      {isInstallment && (
                        <button
                          type="button"
                          onClick={() => onPayDebtInstallment(debt.id)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-900 text-white rounded-xl text-xs font-semibold hover:bg-slate-800 transition-colors shadow-xs"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Pagar Parcela {nextInstallmentNumber}/{debt.totalInstallments}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onSettleDebt(debt.id)}
                        className={`${
                          isInstallment ? "px-3" : "w-full"
                        } inline-flex items-center justify-center gap-1.5 py-2 bg-emerald-600 text-white rounded-xl text-xs font-semibold hover:bg-emerald-700 transition-colors shadow-xs`}
                      >
                        <Check className="w-3.5 h-3.5" />
                        Quitar Endividamento
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Lançamentos na Categoria Endividamento (vindos da tabela de despesas com categoria Endividamento) */}
      {displayedExpenses.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h4 className="font-bold text-slate-900 text-base">
                Lançamentos Avulsos na Categoria Endividamento
              </h4>
              <p className="text-xs text-slate-500">
                Lançamentos classificados na categoria Endividamento (isolados das despesas do mês)
              </p>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 bg-rose-50 text-rose-700 rounded-full">
              {displayedExpenses.length} item(ns)
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-600">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase border-b border-slate-100">
                <tr>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5">Descrição</th>
                  <th className="px-6 py-3.5">Membro</th>
                  <th className="px-6 py-3.5">Data</th>
                  <th className="px-6 py-3.5 text-right">Valor</th>
                  <th className="px-6 py-3.5 text-center">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {displayedExpenses.map((exp) => {
                  const member = familyMembers.find((m) => m.id === exp.memberId);
                  return (
                    <tr key={exp.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            exp.status === "paid"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-rose-100 text-rose-700"
                          }`}
                        >
                          <Clock className="w-3 h-3" />
                          {exp.status === "paid" ? "Quitado" : "Em Aberto"}
                        </span>
                      </td>
                      <td className="px-6 py-4 font-semibold text-slate-900">{exp.description}</td>
                      <td className="px-6 py-4 text-xs">
                        {member?.avatar || "👤"} {member?.name || "Família"}
                      </td>
                      <td className="px-6 py-4 text-xs">{formatDate(exp.date)}</td>
                      <td className="px-6 py-4 text-right font-bold text-rose-600">
                        {formatCurrency(exp.amount)}
                      </td>
                      <td className="px-6 py-4 text-center">
                        <div className="inline-flex items-center gap-2">
                          {onToggleExpenseStatus && (
                            <button
                              type="button"
                              onClick={() => onToggleExpenseStatus(exp.id)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-semibold border border-emerald-200"
                            >
                              {exp.status === "paid" ? "Reabrir" : "Quitar"}
                            </button>
                          )}
                          {onDeleteExpense && (
                            <button
                              type="button"
                              onClick={() => onDeleteExpense(exp.id)}
                              className="p-1 text-slate-400 hover:text-rose-600 rounded-md"
                              title="Excluir"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal de Cadastro de Endividamento */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl p-6 max-w-lg w-full shadow-xl border border-slate-200 my-8">
            <h3 className="text-lg font-bold text-slate-900 mb-1">
              Lançar na Categoria Endividamento
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Este registro ficará separado das despesas totais e contas mensais.
            </p>

            {/* Toggle de Tipo */}
            <div className="grid grid-cols-2 gap-2 mb-4">
              <button
                type="button"
                onClick={() => {
                  setDebtMode("overdue");
                  setTotalInstallments("1");
                }}
                className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-all ${
                  debtMode === "overdue"
                    ? "bg-rose-50 border-rose-500 text-rose-700"
                    : "border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
              >
                Endividamento / Em Atraso
              </button>
              <button
                type="button"
                onClick={() => {
                  setDebtMode("installment");
                  setCategory(ENDIVIDAMENTO_CATEGORY);
                  if (parseInt(totalInstallments, 10) <= 1) setTotalInstallments("10");
                }}
                className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-all ${
                  debtMode === "installment"
                    ? "bg-slate-900 border-slate-900 text-white"
                    : "border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
              >
                Acordo Parcelado (Endividamento)
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Descrição do Endividamento
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Empréstimo Banco, Fatura antiga, Renegociação..."
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Credor / Instituição
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Itaú, Nubank, Serasa..."
                    value={creditor}
                    onChange={(e) => setCreditor(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-rose-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Categoria
                  </label>
                  {debtMode === "installment" ? (
                    <input
                      type="text"
                      readOnly
                      value={ENDIVIDAMENTO_CATEGORY}
                      className="w-full px-3 py-2 bg-rose-50 border border-rose-200 rounded-xl text-sm font-semibold text-rose-700 outline-none"
                    />
                  ) : (
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as DebtRecord["category"])}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-rose-500"
                    >
                      {ENDIVIDAMENTO_SUBTYPES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              {debtMode === "overdue" ? (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Valor Atualizado (R$)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        required
                        placeholder="0,00"
                        value={totalAmount}
                        onChange={(e) => setTotalAmount(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-rose-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Valor Original (Opcional)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        placeholder="0,00"
                        value={originalAmount}
                        onChange={(e) => setOriginalAmount(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-rose-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Vencimento Orig.
                      </label>
                      <input
                        type="date"
                        value={dueDate}
                        onChange={(e) => setDueDate(e.target.value)}
                        className="w-full px-2.5 py-2 border border-slate-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-rose-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Dias em Atraso
                      </label>
                      <input
                        type="number"
                        min="1"
                        placeholder="Ex: 45"
                        value={daysOverdue}
                        onChange={(e) => setDaysOverdue(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-rose-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Juros (% a.m.)
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        placeholder="Ex: 8.5"
                        value={interestRate}
                        onChange={(e) => setInterestRate(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-rose-500"
                      />
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Valor Total do Acordo (R$)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        required
                        placeholder="Ex: 3000,00"
                        value={totalAmount}
                        onChange={(e) => handleTotalChange(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-rose-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Valor da Parcela (R$)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        required
                        placeholder="Ex: 300,00"
                        value={installmentAmount}
                        onChange={(e) => handleInstallmentAmountChange(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-rose-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Qtd. Parcelas
                      </label>
                      <input
                        type="number"
                        min="2"
                        max="360"
                        required
                        value={totalInstallments}
                        onChange={(e) => handleInstallmentsCountChange(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-rose-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Já Pagas
                      </label>
                      <input
                        type="number"
                        min="0"
                        max={Math.max(0, (parseInt(totalInstallments, 10) || 2) - 1)}
                        value={paidInstallments}
                        onChange={(e) => setPaidInstallments(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-rose-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        1º / Próx. Venc.
                      </label>
                      <input
                        type="date"
                        value={dueDate}
                        onChange={(e) => setDueDate(e.target.value)}
                        className="w-full px-2.5 py-2 border border-slate-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-rose-500"
                      />
                    </div>
                  </div>

                  {modalPreviewItems.length > 0 && (
                    <div className="bg-rose-50/60 border border-rose-200 rounded-xl p-3 space-y-1.5">
                      <span className="text-xs font-semibold text-rose-800 block">
                        Cronograma do acordo ({modalPreviewItems.length}x restantes):{" "}
                        {modalPreviewItems[0].label} até{" "}
                        {modalPreviewItems[modalPreviewItems.length - 1].label}
                      </span>
                    </div>
                  )}
                </>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Membro Responsável
                  </label>
                  <select
                    value={memberId}
                    onChange={(e) => setMemberId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-rose-500"
                  >
                    {familyMembers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Observações (Opcional)
                  </label>
                  <input
                    type="text"
                    placeholder="Detalhes da negociação..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm outline-none focus:ring-2 focus:ring-rose-500"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 border border-slate-200 text-slate-600 text-xs sm:text-sm rounded-xl font-medium hover:bg-slate-50 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-rose-600 text-white text-xs sm:text-sm rounded-xl font-semibold hover:bg-rose-700 transition-colors shadow-xs"
                >
                  Salvar Endividamento
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
