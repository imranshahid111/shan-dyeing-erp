import { useEffect, useState } from 'react';
import { Download, Loader2, Printer } from 'lucide-react';
import { PDFDownloadLink, pdf } from '@react-pdf/renderer';
import * as XLSX from 'xlsx';
import { dashboardService, KinarCutPackingReport } from '../services/dashboardService';
import { organizationService, Organization } from '../services/organizationService';
import { customerService, CustomerItem } from '../services/customerService';
import { PDFKinarCutPacking } from './PDFKinarCutPacking';
import SearchablePartySelect from './SearchablePartySelect';
import {
  formatCurrency,
  formatNumber,
  formatReportDate,
  getPrintDateTime,
} from '../utils/dateWiseSalesUtils';
import { toast } from 'sonner';

interface KinarCutPackingReportProps {
  fromDate: string;
  toDate: string;
  reportType: 'kinar_cut' | 'packing';
}

export default function KinarCutPackingReportView({
  fromDate,
  toDate,
  reportType,
}: KinarCutPackingReportProps) {
  const [customers, setCustomers] = useState<CustomerItem[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | ''>('');
  const [report, setReport] = useState<KinarCutPackingReport | null>(null);
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [loading, setLoading] = useState(false);

  const isPacking = reportType === 'packing';
  const reportTitle = isPacking ? 'Packing Report' : 'Kinar Cut Report';

  useEffect(() => {
    customerService.getCustomers('', 1, 1000).then((res) => setCustomers(res.data)).catch(console.error);
    organizationService.getOrganization().then(setOrganization).catch(console.error);
  }, []);

  useEffect(() => {
    const fetchReport = async () => {
      if (!fromDate || !toDate) return;
      setLoading(true);
      try {
        const data = await dashboardService.getKinarCutPackingReport({
          type: reportType,
          fromDate,
          toDate,
          customerId: selectedCustomerId || undefined,
        });
        setReport(data);
      } catch (err) {
        console.error(err);
        toast.error(`Failed to load ${reportTitle.toLowerCase()}`);
        setReport(null);
      } finally {
        setLoading(false);
      }
    };
    fetchReport();
  }, [fromDate, toDate, selectedCustomerId, reportType, reportTitle]);

  const selectedPartyName =
    customers.find((c) => c.id === selectedCustomerId)?.name || 'All Parties';

  const handlePrint = async () => {
    if (!report || !organization) return;
    try {
      const blob = await pdf(
        <PDFKinarCutPacking report={report} org={organization} partyName={selectedPartyName} />
      ).toBlob();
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

  const handleExcel = () => {
    if (!report) return;
    const headers = ['Sr No', 'Date', 'Party Name', 'Invoice No', 'DO No', 'Lot No', 'Qty', 'Price', 'Total'];
    const rows: (string | number)[][] = report.data.map((r, idx) => [
      idx + 1,
      formatReportDate(r.date),
      r.partyName,
      r.invoiceNo,
      r.doNo || r.challanNo || '—',
      r.lotNo || '—',
      r.qty,
      r.price,
      r.total,
    ]);
    rows.push([
      '',
      'TOTAL',
      `${report.data.length} Invoices`,
      '',
      '',
      '',
      report.totals.totalQty,
      '',
      report.totals.totalAmount,
    ]);

    const sheetRows: (string | number)[][] = [
      [reportTitle.toUpperCase()],
      ['From Date', fromDate],
      ['To Date', toDate],
      ['Party', selectedPartyName],
      [],
      headers,
      ...rows,
    ];

    const ws = XLSX.utils.aoa_to_sheet(sheetRows);
    ws['!cols'] = headers.map((h) => ({ wch: Math.max(h.length + 4, 15) }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, isPacking ? 'Packing Report' : 'Kinar Cut Report');
    const slug = isPacking ? 'Packing-Report' : 'Kinar-Cut-Report';
    XLSX.writeFile(wb, `${slug}_${fromDate}_${toDate}.xlsx`);
    toast.success('Excel exported');
  };

  const companyName = organization?.name || 'SHAN DYEING';

  return (
    <div className="flex flex-col h-full">
      <div className="p-5 border-b border-gray-100 flex flex-wrap items-center justify-between gap-4 print:hidden bg-gradient-to-r from-slate-50 to-white">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <SearchablePartySelect
            value={selectedCustomerId}
            onChange={(id) => setSelectedCustomerId(id)}
            customers={customers}
            label="Party"
            placeholder="All Parties"
            allowAll={true}
            className="min-w-[220px] max-w-xs relative flex-1"
            labelColorClass="text-indigo-600"
          />
          <span className="px-2.5 py-1 rounded-full bg-slate-100 text-xs font-bold text-slate-700 border border-slate-200">
            Party: {selectedPartyName}
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={handlePrint}
            disabled={!report || !organization || report.data.length === 0}
            className="flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors shadow-lg shadow-blue-500/20 font-black text-sm disabled:opacity-50"
          >
            <Printer size={20} /> Print
          </button>
          <button
            onClick={handleExcel}
            disabled={!report || report.data.length === 0}
            className="flex items-center gap-2 px-6 py-3 bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 transition-colors shadow-lg shadow-emerald-500/20 font-black text-sm disabled:opacity-50"
          >
            <Download size={20} /> Excel
          </button>
          {organization && report && report.data.length > 0 && (
            <PDFDownloadLink
              document={
                <PDFKinarCutPacking
                  report={report}
                  org={organization}
                  partyName={selectedPartyName}
                />
              }
              fileName={`${isPacking ? 'Packing' : 'Kinar-Cut'}-Report_${fromDate}_${toDate}.pdf`}
              className="flex items-center gap-2 px-6 py-3 bg-rose-600 text-white rounded-xl hover:bg-rose-700 transition-colors shadow-lg shadow-rose-500/20 font-black text-sm no-underline"
            >
              {({ loading: pdfLoading }) => (
                <>
                  <Download size={20} />
                  {pdfLoading ? 'Generating...' : 'PDF'}
                </>
              )}
            </PDFDownloadLink>
          )}
        </div>
      </div>

      <div className="relative flex-1 p-5 overflow-x-auto space-y-4">
        {loading && (
          <div className="absolute inset-0 bg-white/70 backdrop-blur-sm z-10 flex items-center justify-center">
            <Loader2 className="animate-spin text-indigo-600" size={32} />
          </div>
        )}

        {!loading && report && report.data.length === 0 && (
          <div className="text-center py-16 text-gray-400 font-semibold">
            No {isPacking ? 'packing' : 'kinar cut'} records found for the selected period.
          </div>
        )}

        {report && report.data.length > 0 && (
          <div className="max-w-5xl mx-auto border border-gray-300 bg-white shadow-sm">
            <div className="bg-slate-200 border-b border-gray-400 p-4 flex justify-between items-start">
              <div>
                <h1 className="text-lg font-black uppercase tracking-wide text-slate-900">
                  {companyName}
                </h1>
                {organization?.address && (
                  <p className="text-xs text-slate-600 mt-1">{organization.address}</p>
                )}
                {organization?.phone && (
                  <p className="text-xs text-slate-600">Tel: {organization.phone}</p>
                )}
              </div>
              <div className="text-right">
                <p className="text-sm font-black uppercase text-slate-900">{reportTitle}</p>
                <p className="text-xs text-indigo-700 font-bold mt-1">Party: {selectedPartyName}</p>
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
                    <th className="border border-gray-400 px-3 py-2 text-center text-sm font-black uppercase text-black w-12">
                      #
                    </th>
                    <th className="border border-gray-400 px-3 py-2 text-left text-sm font-black uppercase text-black">
                      Date
                    </th>
                    <th className="border border-gray-400 px-3 py-2 text-left text-sm font-black uppercase text-black">
                      Party Name
                    </th>
                    <th className="border border-gray-400 px-3 py-2 text-left text-sm font-black uppercase text-black">
                      Invoice No
                    </th>
                    <th className="border border-gray-400 px-3 py-2 text-left text-sm font-black uppercase text-black">
                      DO No
                    </th>
                    <th className="border border-gray-400 px-3 py-2 text-left text-sm font-black uppercase text-black">
                      Lot No
                    </th>
                    <th className="border border-gray-400 px-3 py-2 text-right text-sm font-black uppercase text-black">
                      Qty
                    </th>
                    <th className="border border-gray-400 px-3 py-2 text-right text-sm font-black uppercase text-black">
                      Price
                    </th>
                    <th className="border border-gray-400 px-3 py-2 text-right text-sm font-black uppercase text-black">
                      Total
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {report.data.map((row, idx) => (
                    <tr
                      key={`${row.invoiceNo}-${idx}`}
                      className={idx % 2 === 1 ? 'bg-slate-50' : 'bg-white'}
                    >
                      <td className="border border-gray-300 px-3 py-2 text-center font-semibold text-gray-600">
                        {idx + 1}
                      </td>
                      <td className="border border-gray-300 px-3 py-2 whitespace-nowrap font-semibold text-black">
                        {formatReportDate(row.date)}
                      </td>
                      <td className="border border-gray-300 px-3 py-2 font-bold text-black">
                        {row.partyName}
                      </td>
                      <td className="border border-gray-300 px-3 py-2 font-mono font-bold text-black">
                        {row.invoiceNo}
                      </td>
                      <td className="border border-gray-300 px-3 py-2 font-mono font-semibold text-black">
                        {row.doNo || row.challanNo || '—'}
                      </td>
                      <td className="border border-gray-300 px-3 py-2 font-mono font-bold text-indigo-700">
                        {row.lotNo || '—'}
                      </td>
                      <td className="border border-gray-300 px-3 py-2 text-right tabular-nums font-bold text-black">
                        {formatNumber(row.qty, 2)}
                      </td>
                      <td className="border border-gray-300 px-3 py-2 text-right tabular-nums font-semibold text-black">
                        {formatNumber(row.price, 2)}
                      </td>
                      <td className="border border-gray-300 px-3 py-2 text-right tabular-nums font-black text-black">
                        {formatCurrency(row.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-300 font-black text-black">
                    <td
                      colSpan={6}
                      className="border border-gray-400 px-3 py-2.5 text-right uppercase text-sm tracking-wider text-black"
                    >
                      Total ({report.data.length} Invoices)
                    </td>
                    <td className="border border-gray-400 px-3 py-2.5 text-right tabular-nums text-black">
                      {formatNumber(report.totals.totalQty, 2)}
                    </td>
                    <td className="border border-gray-400 px-3 py-2.5"></td>
                    <td className="border border-gray-400 px-3 py-2.5 text-right tabular-nums text-black">
                      {formatCurrency(report.totals.totalAmount)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
