import { useEffect, useMemo, useState, useTransition } from 'react';
import { Download, Loader2, Printer, Layers } from 'lucide-react';
import { pdf } from '@react-pdf/renderer';
import * as XLSX from 'xlsx';
import { dashboardService, DateWiseSalesReport } from '../services/dashboardService';
import { organizationService, Organization } from '../services/organizationService';
import { customerService, CustomerItem } from '../services/customerService';
import { qualityService, QualityItem } from '../services/qualityService';
import { PDFDateWiseSales } from './PDFDateWiseSales';
import SearchablePartySelect from './SearchablePartySelect';
import {
  formatCurrency,
  formatNumber,
  formatReportDate,
  getPrintDateTime,
} from '../utils/dateWiseSalesUtils';
import { toast } from 'sonner';

interface DateWiseSalesReportViewProps {
  fromDate: string;
  toDate: string;
  customerId?: number | '';
  qualityId?: number | '';
  onCustomerIdChange?: (id: number | '') => void;
  onQualityIdChange?: (id: number | '') => void;
}

export default function DateWiseSalesReportView({
  fromDate,
  toDate,
  customerId: customerIdProp,
  qualityId: qualityIdProp,
  onCustomerIdChange,
  onQualityIdChange,
}: DateWiseSalesReportViewProps) {
  const [customers, setCustomers] = useState<CustomerItem[]>([]);
  const [qualities, setQualities] = useState<QualityItem[]>([]);
  const [internalCustomerId, setInternalCustomerId] = useState<number | ''>('');
  const [internalQualityId, setInternalQualityId] = useState<number | ''>('');
  const [viewMode, setViewMode] = useState<'list' | 'qualityWise'>('qualityWise');
  const [unitView, setUnitView] = useState<'both' | 'meters' | 'gaz'>('both');
  const [activeProcessBtn, setActiveProcessBtn] = useState<'' | 'Dyeing' | 'Redyeing'>('Dyeing');
  const [processType, setProcessType] = useState<'' | 'Dyeing' | 'Redyeing'>('Dyeing');
  const [isPending, startTransition] = useTransition();
  const [pdfGenerating, setPdfGenerating] = useState(false);
  const [report, setReport] = useState<DateWiseSalesReport | null>(null);
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [loading, setLoading] = useState(false);
  const [showQualitySummary, setShowQualitySummary] = useState(false);

  const selectedCustomerId = customerIdProp !== undefined ? customerIdProp : internalCustomerId;
  const selectedQualityId = qualityIdProp !== undefined ? qualityIdProp : internalQualityId;
  const setSelectedCustomerId = customerIdProp !== undefined ? () => {} : setInternalCustomerId;
  const setSelectedQualityId = qualityIdProp !== undefined ? () => {} : setInternalQualityId;
  const filtersControlledExternally = customerIdProp !== undefined || qualityIdProp !== undefined;

  useEffect(() => {
    customerService.getCustomers('', 1, 1000).then((res) => setCustomers(res.data)).catch(console.error);
    qualityService.getQualities().then((res: any) => setQualities(res || [])).catch(console.error);
    organizationService.getOrganization().then(setOrganization).catch(console.error);
  }, []);

  useEffect(() => {
    const fetchReport = async () => {
      if (!fromDate || !toDate) return;
      setLoading(true);
      try {
        const data = await dashboardService.getDateWiseSales({
          fromDate,
          toDate,
          customerId: selectedCustomerId || undefined,
          qualityId: selectedQualityId || undefined,
        });
        setReport(data);
      } catch (err) {
        console.error(err);
        toast.error('Failed to load date wise sales report');
        setReport(null);
      } finally {
        setLoading(false);
      }
    };
    fetchReport();
  }, [fromDate, toDate, selectedCustomerId, selectedQualityId]);

  const filteredReport = useMemo<DateWiseSalesReport | null>(() => {
    if (!report) return null;
    if (!processType) return report;

    const target = processType.toLowerCase();
    const filteredData = report.data.filter(
      (row) => String(row.processType || 'Dyeing').toLowerCase() === target
    );

    const totals = filteredData.reduce(
      (acc, row) => {
        const gaz = row.gazana ?? row.quantity ?? 0;
        const mtr = row.meters ?? gaz * 0.9144;
        acc.gazana += gaz;
        acc.meters += mtr;
        acc.quantity += gaz;
        acc.amount += row.amount;
        return acc;
      },
      { gazana: 0, meters: 0, quantity: 0, amount: 0 }
    );
    totals.gazana = parseFloat(totals.gazana.toFixed(2));
    totals.meters = parseFloat(totals.meters.toFixed(2));
    totals.quantity = totals.gazana;
    totals.amount = parseFloat(totals.amount.toFixed(2));

    const qMap = new Map<
      string,
      { qualityName: string; gazana: number; meters: number; quantity: number; amount: number; billCount: number }
    >();
    filteredData.forEach((row) => {
      const key = row.qualityName || 'Unknown';
      const existing = qMap.get(key) || {
        qualityName: key,
        gazana: 0,
        meters: 0,
        quantity: 0,
        amount: 0,
        billCount: 0,
      };
      const gaz = row.gazana ?? row.quantity ?? 0;
      const mtr = row.meters ?? gaz * 0.9144;
      existing.gazana += gaz;
      existing.meters += mtr;
      existing.quantity += gaz;
      existing.amount += row.amount;
      existing.billCount += 1;
      qMap.set(key, existing);
    });

    const qualitySummary = Array.from(qMap.values())
      .map((q) => ({
        ...q,
        gazana: parseFloat(q.gazana.toFixed(2)),
        meters: parseFloat(q.meters.toFixed(2)),
        quantity: parseFloat(q.quantity.toFixed(2)),
        amount: parseFloat(q.amount.toFixed(2)),
      }))
      .sort((a, b) => a.qualityName.localeCompare(b.qualityName));

    return {
      ...report,
      data: filteredData,
      totals,
      qualitySummary,
    };
  }, [report, processType]);

  const qualityGroups = useMemo(() => {
    if (!filteredReport?.data.length) return [];
    const map = new Map<string, typeof filteredReport.data>();
    filteredReport.data.forEach((row) => {
      const key = row.qualityName || 'Unknown';
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(row);
    });
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([qualityName, rows]) => {
        const gazana = rows.reduce((s, r) => s + (r.gazana ?? r.quantity ?? 0), 0);
        const meters = rows.reduce((s, r) => s + (r.meters ?? ((r.gazana ?? r.quantity ?? 0) * 0.9144)), 0);
        return {
          qualityName,
          rows,
          gazana,
          meters,
          quantity: gazana,
          amount: rows.reduce((s, r) => s + r.amount, 0),
        };
      });
  }, [filteredReport]);

  const selectedQualityName =
    report?.selectedQuality?.name ||
    qualities.find((q) => q.id === selectedQualityId)?.name ||
    'All Qualities';

  const selectedPartyName =
    customers.find((c) => c.id === selectedCustomerId)?.name || 'All Parties';

  const handleProcessChange = (type: '' | 'Dyeing' | 'Redyeing') => {
    setActiveProcessBtn(type);
    startTransition(() => {
      setProcessType(type);
    });
  };

  const handlePrint = async () => {
    if (!filteredReport || !organization) return;
    try {
      const blob = await pdf(<PDFDateWiseSales report={filteredReport} org={organization} unit={unitView} />).toBlob();
      const url = URL.createObjectURL(blob);
      const w = window.open(url, '_blank', 'width=900,height=1100');
      if (!w) {
        toast.error('Please allow popups to print');
        return;
      }
      w.onload = () => setTimeout(() => w.print(), 800);
    } catch {
      toast.error('Failed to generate PDF');
    }
  };

  const handleDownloadPdf = async () => {
    if (!filteredReport || !organization) return;
    try {
      setPdfGenerating(true);
      const blob = await pdf(<PDFDateWiseSales report={filteredReport} org={organization} unit={unitView} />).toBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Date-Wise-Sales_${fromDate}_${toDate}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      toast.error('Failed to generate PDF');
    } finally {
      setPdfGenerating(false);
    }
  };

  const handleExcel = () => {
    if (!filteredReport) return;
    let headers: string[];
    let rows: (string | number)[][];
    const totalGazana = filteredReport.totals.gazana ?? filteredReport.totals.quantity ?? 0;
    const totalMeters = filteredReport.totals.meters ?? (totalGazana * 0.9144);

    if (unitView === 'both') {
      headers = ['Date', 'Bill No', 'Challan No', 'Party Name', 'Quality Name', 'Gazana (Gaz)', 'Meters (Mtr)', 'Rate', 'Amount'];
      rows = filteredReport.data.map((r) => {
        const gaz = r.gazana ?? r.quantity ?? 0;
        const mtr = r.meters ?? (gaz * 0.9144);
        return [
          formatReportDate(r.date),
          r.billNo,
          r.challanNo,
          r.partyName,
          r.qualityName,
          parseFloat(gaz.toFixed(2)),
          parseFloat(mtr.toFixed(2)),
          r.rate,
          r.amount,
        ];
      });
      rows.push(['', '', '', '', 'TOTAL', parseFloat(totalGazana.toFixed(2)), parseFloat(totalMeters.toFixed(2)), '', filteredReport.totals.amount]);
    } else if (unitView === 'meters') {
      headers = ['Date', 'Bill No', 'Challan No', 'Party Name', 'Quality Name', 'Quantity (Meters)', 'Rate', 'Amount'];
      rows = filteredReport.data.map((r) => {
        const gaz = r.gazana ?? r.quantity ?? 0;
        const mtr = r.meters ?? (gaz * 0.9144);
        return [
          formatReportDate(r.date),
          r.billNo,
          r.challanNo,
          r.partyName,
          r.qualityName,
          parseFloat(mtr.toFixed(2)),
          r.rate,
          r.amount,
        ];
      });
      rows.push(['', '', '', '', 'TOTAL', parseFloat(totalMeters.toFixed(2)), '', filteredReport.totals.amount]);
    } else {
      headers = ['Date', 'Bill No', 'Challan No', 'Party Name', 'Quality Name', 'Quantity (Gazana)', 'Rate', 'Amount'];
      rows = filteredReport.data.map((r) => {
        const gaz = r.gazana ?? r.quantity ?? 0;
        return [
          formatReportDate(r.date),
          r.billNo,
          r.challanNo,
          r.partyName,
          r.qualityName,
          parseFloat(gaz.toFixed(2)),
          r.rate,
          r.amount,
        ];
      });
      rows.push(['', '', '', '', 'TOTAL', parseFloat(totalGazana.toFixed(2)), '', filteredReport.totals.amount]);
    }

    const sheetRows: (string | number)[][] = [
      ['DATE WISE SALES REPORT'],
      ['From Date', fromDate],
      ['To Date', toDate],
      ['Party', customers.find((c) => c.id === selectedCustomerId)?.name || 'All'],
      ['Quality', qualities.find((q) => q.id === selectedQualityId)?.name || 'All'],
      ['Process', processType || 'All (Dyeing & Redyeing)'],
      ['Unit', unitView === 'both' ? 'Both (Gaz & Meters)' : unitView === 'meters' ? 'Meters Only' : 'Gazana Only'],
      [],
      headers,
      ...rows,
    ];

    const ws = XLSX.utils.aoa_to_sheet(sheetRows);
    ws['!cols'] = headers.map((h) => ({ wch: Math.max(h.length + 2, 14) }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Date Wise Sales');
    XLSX.writeFile(wb, `Date-Wise-Sales_${fromDate}_${toDate}.xlsx`);
    toast.success('Excel exported');
  };

  const companyName = organization?.name || 'SHAN DYEING';

  return (
    <div className="flex flex-col h-full">
      <div className="p-5 border-b border-gray-100 flex flex-col gap-4 print:hidden bg-gradient-to-r from-slate-50 to-white">
        {!filtersControlledExternally && (
          <div className="flex flex-wrap gap-3">
            <SearchablePartySelect
              value={selectedCustomerId}
              onChange={(id) => setSelectedCustomerId(id)}
              customers={customers}
              label="Party"
              placeholder="All Parties"
              allowAll={true}
              className="min-w-[180px] relative flex-1"
              labelColorClass="text-indigo-600"
            />
            <div className="min-w-[200px] relative">
              <label className="absolute -top-2 left-3 bg-white px-1 text-[10px] font-black text-purple-600 uppercase tracking-wider">Quality Wise</label>
              <select
                className="w-full px-3 py-2.5 rounded-lg border border-purple-200 font-semibold text-sm bg-purple-50/50 focus:ring-2 focus:ring-purple-500/20 focus:border-purple-400 outline-none"
                value={selectedQualityId}
                onChange={(e) => setSelectedQualityId(e.target.value ? Number(e.target.value) : '')}
              >
                <option value="">All Qualities</option>
                {qualities.map((q) => (
                  <option key={q.id} value={q.id}>{q.name}</option>
                ))}
              </select>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2 items-center">
            <span className="text-[10px] font-black uppercase text-gray-400 tracking-wider">Active Filters:</span>
            <span className="px-2.5 py-1 rounded-full bg-slate-100 text-xs font-bold text-slate-700 border border-slate-200">
              Party: {selectedPartyName}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-purple-100 text-xs font-bold text-purple-800 border border-purple-200">
              Quality: {selectedQualityName}
            </span>
            <div className="flex rounded-lg border border-gray-200 overflow-hidden bg-white shadow-sm ml-1">
              {(['Dyeing', 'Redyeing', ''] as const).map((type) => (
                <button
                  key={type || 'all'}
                  type="button"
                  onClick={() => handleProcessChange(type)}
                  className={`px-3 py-1.5 text-xs font-bold transition-all ${
                    activeProcessBtn === type
                      ? 'bg-blue-600 text-white'
                      : 'bg-white text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  {type || 'All'}
                </button>
              ))}
            </div>
            {!selectedQualityId && (
              <div className="flex items-center gap-2 ml-2">
                <div className="flex rounded-lg border border-gray-200 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setViewMode('qualityWise')}
                    className={`px-3 py-1.5 text-xs font-bold flex items-center gap-1 ${viewMode === 'qualityWise' ? 'bg-purple-600 text-white' : 'bg-white text-gray-600'}`}
                  >
                    <Layers size={14} /> Quality Wise
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    className={`px-3 py-1.5 text-xs font-bold ${viewMode === 'list' ? 'bg-indigo-600 text-white' : 'bg-white text-gray-600'}`}
                  >
                    List View
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setShowQualitySummary(!showQualitySummary)}
                  className={`px-3 py-1.5 text-xs font-bold rounded-lg border ${showQualitySummary ? 'bg-purple-100 border-purple-200 text-purple-800' : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'}`}
                >
                  {showQualitySummary ? 'Hide Summary' : 'View Summary'}
                </button>
              </div>
            )}
            <div className="flex rounded-lg border border-gray-200 overflow-hidden bg-white shadow-sm ml-2">
              <button
                type="button"
                onClick={() => setUnitView('both')}
                className={`px-3 py-1.5 text-xs font-bold transition-all ${
                  unitView === 'both' ? 'bg-slate-800 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'
                }`}
              >
                Both (Gaz & Mtr)
              </button>
              <button
                type="button"
                onClick={() => setUnitView('meters')}
                className={`px-3 py-1.5 text-xs font-bold transition-all ${
                  unitView === 'meters' ? 'bg-slate-800 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'
                }`}
              >
                Meters Only
              </button>
              <button
                type="button"
                onClick={() => setUnitView('gaz')}
                className={`px-3 py-1.5 text-xs font-bold transition-all ${
                  unitView === 'gaz' ? 'bg-slate-800 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'
                }`}
              >
                Gazana Only
              </button>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
          <button onClick={handlePrint} disabled={!filteredReport || !organization} className="flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors shadow-lg shadow-blue-500/20 font-black text-sm disabled:opacity-50">
            <Printer size={20} /> Print
          </button>
          <button onClick={handleExcel} disabled={!filteredReport} className="flex items-center gap-2 px-6 py-3 bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 transition-colors shadow-lg shadow-emerald-500/20 font-black text-sm disabled:opacity-50">
            <Download size={20} /> Excel
          </button>
          {organization && filteredReport && (
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={pdfGenerating}
              className="flex items-center gap-2 px-6 py-3 bg-rose-600 text-white rounded-xl hover:bg-rose-700 transition-colors shadow-lg shadow-rose-500/20 font-black text-sm disabled:opacity-50"
            >
              {pdfGenerating ? <Loader2 className="animate-spin" size={20} /> : <Download size={20} />}
              {pdfGenerating ? 'Generating...' : 'PDF'}
            </button>
          )}
          </div>
        </div>
      </div>

      <div className="relative flex-1 p-5 overflow-x-auto space-y-4">
        {(loading || isPending) && (
          <div className="absolute inset-0 bg-white/70 backdrop-blur-sm z-10 flex items-center justify-center">
            <Loader2 className="animate-spin text-indigo-600" size={32} />
          </div>
        )}

        {!loading && filteredReport && filteredReport.data.length === 0 && (
          <div className="text-center py-16 text-gray-400 font-semibold">No sales records for the selected period.</div>
        )}

        {filteredReport && filteredReport.data.length > 0 && (
          <>
            {/* Quality Wise Summary */}
            {showQualitySummary && (filteredReport.qualitySummary?.length ?? 0) > 0 && !selectedQualityId && (
              <div className="max-w-6xl mx-auto border border-purple-200 rounded-lg overflow-hidden bg-white shadow-sm print:hidden">
                <div className="bg-purple-100 px-4 py-2 border-b border-purple-200">
                  <p className="text-xs font-black uppercase tracking-wider text-purple-900">Quality Wise Summary</p>
                </div>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-purple-50 text-left">
                      <th className="px-4 py-2 text-xs font-black uppercase text-purple-800">Quality Name</th>
                      <th className="px-4 py-2 text-xs font-black uppercase text-purple-800 text-right">Bills</th>
                      {unitView === 'both' ? (
                        <>
                          <th className="px-4 py-2 text-xs font-black uppercase text-purple-800 text-right">Gazana (Gaz)</th>
                          <th className="px-4 py-2 text-xs font-black uppercase text-purple-800 text-right">Meters (Mtr)</th>
                        </>
                      ) : (
                        <th className="px-4 py-2 text-xs font-black uppercase text-purple-800 text-right">
                          {unitView === 'meters' ? 'Qty (Meters)' : 'Qty (Gazana)'}
                        </th>
                      )}
                      <th className="px-4 py-2 text-xs font-black uppercase text-purple-800 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredReport.qualitySummary!.map((q, idx) => {
                      const rowGazana = q.gazana ?? q.quantity ?? 0;
                      const rowMeters = q.meters ?? (rowGazana * 0.9144);
                      const singleQty = unitView === 'meters' ? rowMeters : rowGazana;

                      return (
                        <tr
                          key={q.qualityName}
                          className={`cursor-pointer hover:bg-purple-50 ${idx % 2 === 1 ? 'bg-gray-50' : ''}`}
                          onClick={() => {
                            const match = qualities.find((item) => item.name === q.qualityName);
                            if (!match) return;
                            if (onQualityIdChange) onQualityIdChange(match.id);
                            else setSelectedQualityId(match.id);
                          }}
                        >
                          <td className="px-4 py-2 font-semibold text-purple-900">{q.qualityName}</td>
                          <td className="px-4 py-2 text-right tabular-nums">{q.billCount}</td>
                          {unitView === 'both' ? (
                            <>
                              <td className="px-4 py-2 text-right tabular-nums">{formatNumber(rowGazana, 2)}</td>
                              <td className="px-4 py-2 text-right tabular-nums">{formatNumber(rowMeters, 2)}</td>
                            </>
                          ) : (
                            <td className="px-4 py-2 text-right tabular-nums">{formatNumber(singleQty, 2)}</td>
                          )}
                          <td className="px-4 py-2 text-right tabular-nums font-bold">{formatCurrency(q.amount)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

          <div className="date-wise-sales-report max-w-6xl mx-auto border border-gray-300 bg-white shadow-sm">
            <div className="bg-slate-200 border-b border-gray-400 p-4 flex justify-between items-start">
              <div>
                <h1 className="text-lg font-black uppercase tracking-wide text-slate-900">{companyName}</h1>
                {organization?.address && <p className="text-xs text-slate-600 mt-1">{organization.address}</p>}
                {organization?.phone && <p className="text-xs text-slate-600">Tel: {organization.phone}</p>}
              </div>
              <div className="text-right">
                <p className="text-sm font-black uppercase text-slate-900">Date Wise Sales Report</p>
                <p className="text-xs text-purple-800 font-bold mt-1">Quality: {selectedQualityName}</p>
                <p className="text-xs text-slate-600 mt-0.5">
                  {formatReportDate(fromDate)} — {formatReportDate(toDate)}
                </p>
                <p className="text-xs text-slate-500">Printed: {getPrintDateTime()}</p>
              </div>
            </div>

            <div className="overflow-x-auto max-h-[560px] overflow-y-auto">
              <table className="w-full border-collapse text-sm text-black">
                <thead className="sticky top-0 z-[1]">
                  <tr className="bg-slate-200 text-black">
                    <th className="border border-gray-400 px-3 py-2 text-left text-sm font-black uppercase text-black">Date</th>
                    <th className="border border-gray-400 px-3 py-2 text-left text-sm font-black uppercase text-black">Bill No</th>
                    <th className="border border-gray-400 px-3 py-2 text-left text-sm font-black uppercase text-black">Challan No</th>
                    <th className="border border-gray-400 px-3 py-2 text-left text-sm font-black uppercase text-black">Party Name</th>
                    <th className="border border-gray-400 px-3 py-2 text-left text-sm font-black uppercase text-black">Quality</th>
                    {unitView === 'both' ? (
                      <>
                        <th className="border border-gray-400 px-3 py-2 text-right text-sm font-black uppercase text-black">Gazana (Gaz)</th>
                        <th className="border border-gray-400 px-3 py-2 text-right text-sm font-black uppercase text-black">Meters (Mtr)</th>
                      </>
                    ) : (
                      <th className="border border-gray-400 px-3 py-2 text-right text-sm font-black uppercase text-black">
                        {unitView === 'meters' ? 'Qty (Meters)' : 'Qty (Gazana)'}
                      </th>
                    )}
                    <th className="border border-gray-400 px-3 py-2 text-right text-sm font-black uppercase text-black">Rate</th>
                    <th className="border border-gray-400 px-3 py-2 text-right text-sm font-black uppercase text-black">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {(viewMode === 'qualityWise' && !selectedQualityId
                    ? qualityGroups.flatMap((group) => [
                        <tr key={`hdr-${group.qualityName}`} className="bg-purple-100">
                          <td colSpan={unitView === 'both' ? 9 : 8} className="border border-purple-300 px-3 py-2 font-black text-black text-sm uppercase tracking-wide">
                            Quality: {group.qualityName}
                          </td>
                        </tr>,
                        ...group.rows.map((row, idx) => {
                          const rowGazana = row.gazana ?? row.quantity ?? 0;
                          const rowMeters = row.meters ?? (rowGazana * 0.9144);
                          const singleQty = unitView === 'meters' ? rowMeters : rowGazana;

                          return (
                            <tr key={`${group.qualityName}-${row.billNo}-${idx}`} className={idx % 2 === 1 ? 'bg-slate-50' : 'bg-white'}>
                              <td className="border border-gray-300 px-3 py-2 whitespace-nowrap font-semibold text-black">{formatReportDate(row.date)}</td>
                              <td className="border border-gray-300 px-3 py-2 font-mono font-bold text-black">{row.billNo}</td>
                              <td className="border border-gray-300 px-3 py-2 font-mono font-semibold text-black">{row.challanNo}</td>
                              <td className="border border-gray-300 px-3 py-2 font-bold text-black">{row.partyName}</td>
                              <td className="border border-gray-300 px-3 py-2 text-black font-black">{row.qualityName}</td>
                              {unitView === 'both' ? (
                                <>
                                  <td className="border border-gray-300 px-3 py-2 text-right tabular-nums font-bold text-black">{formatNumber(rowGazana, 2)}</td>
                                  <td className="border border-gray-300 px-3 py-2 text-right tabular-nums font-bold text-black">{formatNumber(rowMeters, 2)}</td>
                                </>
                              ) : (
                                <td className="border border-gray-300 px-3 py-2 text-right tabular-nums font-bold text-black">{formatNumber(singleQty, 2)}</td>
                              )}
                              <td className="border border-gray-300 px-3 py-2 text-right tabular-nums font-semibold text-black">{formatNumber(row.rate, 2)}</td>
                              <td className="border border-gray-300 px-3 py-2 text-right tabular-nums font-black text-black">{formatCurrency(row.amount)}</td>
                            </tr>
                          );
                        }),
                        <tr key={`sub-${group.qualityName}`} className="bg-purple-50 font-bold text-black">
                          <td colSpan={5} className="border border-purple-200 px-3 py-2 text-right text-sm uppercase text-black font-black">
                            Subtotal — {group.qualityName}
                          </td>
                          {unitView === 'both' ? (
                            <>
                              <td className="border border-purple-200 px-3 py-2 text-right tabular-nums text-black font-black">{formatNumber(group.gazana, 2)}</td>
                              <td className="border border-purple-200 px-3 py-2 text-right tabular-nums text-black font-black">{formatNumber(group.meters, 2)}</td>
                            </>
                          ) : (
                            <td className="border border-purple-200 px-3 py-2 text-right tabular-nums text-black font-black">
                              {formatNumber(unitView === 'meters' ? group.meters : group.gazana, 2)}
                            </td>
                          )}
                          <td className="border border-purple-200 px-3 py-2"></td>
                          <td className="border border-purple-200 px-3 py-2 text-right tabular-nums text-black font-black">{formatCurrency(group.amount)}</td>
                        </tr>,
                      ])
                    : filteredReport.data.map((row, idx) => {
                        const rowGazana = row.gazana ?? row.quantity ?? 0;
                        const rowMeters = row.meters ?? (rowGazana * 0.9144);
                        const singleQty = unitView === 'meters' ? rowMeters : rowGazana;

                        return (
                          <tr key={`${row.billNo}-${row.challanNo}-${idx}`} className={idx % 2 === 1 ? 'bg-slate-50' : 'bg-white'}>
                            <td className="border border-gray-300 px-3 py-2 whitespace-nowrap font-semibold text-black">{formatReportDate(row.date)}</td>
                            <td className="border border-gray-300 px-3 py-2 font-mono font-bold text-black">{row.billNo}</td>
                            <td className="border border-gray-300 px-3 py-2 font-mono font-semibold text-black">{row.challanNo}</td>
                            <td className="border border-gray-300 px-3 py-2 font-bold text-black">{row.partyName}</td>
                            <td className="border border-gray-300 px-3 py-2 text-black font-black">{row.qualityName}</td>
                            {unitView === 'both' ? (
                              <>
                                <td className="border border-gray-300 px-3 py-2 text-right tabular-nums font-bold text-black">{formatNumber(rowGazana, 2)}</td>
                                <td className="border border-gray-300 px-3 py-2 text-right tabular-nums font-bold text-black">{formatNumber(rowMeters, 2)}</td>
                              </>
                            ) : (
                              <td className="border border-gray-300 px-3 py-2 text-right tabular-nums font-bold text-black">{formatNumber(singleQty, 2)}</td>
                            )}
                            <td className="border border-gray-300 px-3 py-2 text-right tabular-nums font-semibold text-black">{formatNumber(row.rate, 2)}</td>
                            <td className="border border-gray-300 px-3 py-2 text-right tabular-nums font-black text-black">{formatCurrency(row.amount)}</td>
                          </tr>
                        );
                      })
                  )}
                  {(() => {
                    const totGazana = filteredReport.totals.gazana ?? filteredReport.totals.quantity ?? 0;
                    const totMeters = filteredReport.totals.meters ?? (totGazana * 0.9144);
                    const singleTot = unitView === 'meters' ? totMeters : totGazana;

                    return (
                      <tr className="bg-slate-300 font-black text-black">
                        <td colSpan={5} className="border border-gray-400 px-3 py-2.5 text-right uppercase text-sm tracking-wider text-black">Grand Total</td>
                        {unitView === 'both' ? (
                          <>
                            <td className="border border-gray-400 px-3 py-2.5 text-right tabular-nums text-black">{formatNumber(totGazana, 2)}</td>
                            <td className="border border-gray-400 px-3 py-2.5 text-right tabular-nums text-black">{formatNumber(totMeters, 2)}</td>
                          </>
                        ) : (
                          <td className="border border-gray-400 px-3 py-2.5 text-right tabular-nums text-black">{formatNumber(singleTot, 2)}</td>
                        )}
                        <td className="border border-gray-400 px-3 py-2.5"></td>
                        <td className="border border-gray-400 px-3 py-2.5 text-right tabular-nums text-black">{formatCurrency(filteredReport.totals.amount)}</td>
                      </tr>
                    );
                  })()}
                </tbody>
              </table>
            </div>
          </div>
          </>
        )}
      </div>
    </div>
  );
}
