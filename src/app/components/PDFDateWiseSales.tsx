import { Page, Text, View, Document, StyleSheet } from '@react-pdf/renderer';
import { Organization } from '../services/organizationService';
import { DateWiseSalesReport } from '../services/dashboardService';
import {
  formatCurrency,
  formatNumber,
  formatReportDate,
  getPrintDateTime,
} from '../utils/dateWiseSalesUtils';

const GRAY_HEADER = '#d9d9d9';
const GRAY_ALT = '#f7f7f7';
const BORDER = '#000';

const styles = StyleSheet.create({
  page: {
    paddingTop: 24,
    paddingBottom: 40,
    paddingHorizontal: 28,
    fontFamily: 'Helvetica',
    fontSize: 10.5,
    color: '#000',
  },
  brandingBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: GRAY_HEADER,
    borderWidth: 1,
    borderColor: BORDER,
    padding: 10,
    marginBottom: 8,
  },
  companyName: { fontSize: 18, fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: 0.8 },
  companyDetail: { fontSize: 9, color: '#333', marginTop: 2 },
  titleBlock: { alignItems: 'flex-end' },
  reportTitle: { fontSize: 15, fontWeight: 'bold', textTransform: 'uppercase' },
  metaText: { fontSize: 9, color: '#444', marginTop: 2 },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: BORDER,
    padding: 6,
    marginBottom: 8,
    backgroundColor: '#fafafa',
  },
  table: { borderWidth: 1, borderColor: BORDER },
  tableRow: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: BORDER, minHeight: 18 },
  tableHeader: { backgroundColor: GRAY_HEADER, fontWeight: 'bold' },
  tableFooter: { backgroundColor: GRAY_HEADER, fontWeight: 'bold' },
  cell: {
    padding: 4.5,
    fontSize: 9,
    borderRightWidth: 1,
    borderRightColor: BORDER,
    textAlign: 'center',
  },
  cellLeft: {
    padding: 4.5,
    fontSize: 9,
    borderRightWidth: 1,
    borderRightColor: BORDER,
    textAlign: 'left',
  },
  cellRight: {
    padding: 4.5,
    fontSize: 9,
    borderRightWidth: 1,
    borderRightColor: BORDER,
    textAlign: 'right',
  },
  cellLast: { padding: 4.5, fontSize: 9, textAlign: 'right' },
  rowAlt: { backgroundColor: GRAY_ALT },
  pageNumber: {
    position: 'absolute',
    bottom: 18,
    left: 0,
    right: 0,
    textAlign: 'center',
    fontSize: 8,
    color: '#666',
  },
});

const COL_SINGLE = {
  date: '10%',
  bill: '10%',
  challan: '10%',
  party: '18%',
  quality: '14%',
  qty: '12%',
  rate: '10%',
  amount: '16%',
};

const COL_BOTH = {
  date: '9%',
  bill: '9%',
  challan: '9%',
  party: '17%',
  quality: '13%',
  gazana: '11%',
  meters: '11%',
  rate: '8%',
  amount: '13%',
};

const Cell = ({
  children,
  width,
  variant = 'center',
  last = false,
  bold = false,
}: {
  children?: React.ReactNode;
  width: string;
  variant?: 'center' | 'left' | 'right';
  last?: boolean;
  bold?: boolean;
}) => {
  const base =
    variant === 'left' ? styles.cellLeft : variant === 'right' ? styles.cellRight : styles.cell;
  return (
    <Text style={[last ? styles.cellLast : base, { width }, bold ? { fontWeight: 'bold' } : {}]}>
      {children ?? ''}
    </Text>
  );
};

export const PDFDateWiseSales = ({
  report,
  org,
  unit = 'both',
}: {
  report: DateWiseSalesReport;
  org: Organization;
  unit?: 'both' | 'meters' | 'gaz';
}) => {
  const companyName = org?.name || 'SHAN DYEING';
  const printDate = getPrintDateTime();
  const isBoth = unit === 'both';
  const col = isBoth ? COL_BOTH : COL_SINGLE;

  return (
    <Document title="Date Wise Sales Report">
      <Page size="A4" orientation="portrait" style={styles.page}>
        <View style={styles.brandingBar}>
          <View>
            <Text style={styles.companyName}>{companyName}</Text>
            {org?.address ? <Text style={styles.companyDetail}>{org.address}</Text> : null}
            {org?.phone ? <Text style={styles.companyDetail}>Tel: {org.phone}</Text> : null}
          </View>
          <View style={styles.titleBlock}>
            <Text style={styles.reportTitle}>Date Wise Sales Report</Text>
            <Text style={styles.metaText}>Print: {printDate}</Text>
          </View>
        </View>

        <View style={styles.infoRow}>
          <Text style={{ fontSize: 7, fontWeight: 'bold' }}>
            From: {report.fromDate ? formatReportDate(report.fromDate) : '—'}
          </Text>
          <Text style={{ fontSize: 7, fontWeight: 'bold' }}>
            To: {report.toDate ? formatReportDate(report.toDate) : '—'}
          </Text>
          <Text style={{ fontSize: 7, fontWeight: 'bold', color: '#5b21b6' }}>
            Quality: {report.selectedQuality?.name || 'All Qualities'}
          </Text>
        </View>

        <View style={styles.table}>
          {isBoth ? (
            <View style={[styles.tableRow, styles.tableHeader]} fixed>
              <Cell width={COL_BOTH.date} bold>Date</Cell>
              <Cell width={COL_BOTH.bill} bold>Bill No</Cell>
              <Cell width={COL_BOTH.challan} bold>Challan No</Cell>
              <Cell width={COL_BOTH.party} variant="left" bold>Party Name</Cell>
              <Cell width={COL_BOTH.quality} variant="left" bold>Quality</Cell>
              <Cell width={COL_BOTH.gazana} variant="right" bold>Gazana</Cell>
              <Cell width={COL_BOTH.meters} variant="right" bold>Meters</Cell>
              <Cell width={COL_BOTH.rate} variant="right" bold>Rate</Cell>
              <Cell width={COL_BOTH.amount} variant="right" last bold>Amount</Cell>
            </View>
          ) : (
            <View style={[styles.tableRow, styles.tableHeader]} fixed>
              <Cell width={COL_SINGLE.date} bold>Date</Cell>
              <Cell width={COL_SINGLE.bill} bold>Bill No</Cell>
              <Cell width={COL_SINGLE.challan} bold>Challan No</Cell>
              <Cell width={COL_SINGLE.party} variant="left" bold>Party Name</Cell>
              <Cell width={COL_SINGLE.quality} variant="left" bold>Quality</Cell>
              <Cell width={COL_SINGLE.qty} variant="right" bold>
                {unit === 'meters' ? 'Qty (Mtr)' : 'Qty (Gaz)'}
              </Cell>
              <Cell width={COL_SINGLE.rate} variant="right" bold>Rate</Cell>
              <Cell width={COL_SINGLE.amount} variant="right" last bold>Amount</Cell>
            </View>
          )}

          {report.data.map((row, idx) => {
            const rowGazana = row.gazana ?? row.quantity ?? 0;
            const rowMeters = row.meters ?? (rowGazana * 0.9144);
            const singleQty = unit === 'meters' ? rowMeters : rowGazana;

            return (
              <View
                key={`${row.billNo}-${row.challanNo}-${idx}`}
                style={[styles.tableRow, idx % 2 === 1 ? styles.rowAlt : {}]}
                wrap={false}
              >
                <Cell width={col.date}>{formatReportDate(row.date)}</Cell>
                <Cell width={col.bill}>{String(row.billNo)}</Cell>
                <Cell width={col.challan}>{String(row.challanNo)}</Cell>
                <Cell width={col.party} variant="left">{row.partyName}</Cell>
                <Cell width={col.quality} variant="left">{row.qualityName}</Cell>
                {isBoth ? (
                  <>
                    <Cell width={COL_BOTH.gazana} variant="right">{formatNumber(rowGazana, 2)}</Cell>
                    <Cell width={COL_BOTH.meters} variant="right">{formatNumber(rowMeters, 2)}</Cell>
                  </>
                ) : (
                  <Cell width={COL_SINGLE.qty} variant="right">{formatNumber(singleQty, 2)}</Cell>
                )}
                <Cell width={col.rate} variant="right">{formatNumber(row.rate, 2)}</Cell>
                <Cell width={col.amount} variant="right" last>{formatCurrency(row.amount)}</Cell>
              </View>
            );
          })}

          {(() => {
            const totGazana = report.totals.gazana ?? report.totals.quantity ?? 0;
            const totMeters = report.totals.meters ?? (totGazana * 0.9144);
            const singleTotQty = unit === 'meters' ? totMeters : totGazana;

            return (
              <View style={[styles.tableRow, styles.tableFooter]} wrap={false}>
                <Cell width={col.date} bold>TOTAL</Cell>
                <Cell width={col.bill} bold></Cell>
                <Cell width={col.challan} bold></Cell>
                <Cell width={col.party} bold></Cell>
                <Cell width={col.quality} bold></Cell>
                {isBoth ? (
                  <>
                    <Cell width={COL_BOTH.gazana} variant="right" bold>
                      {formatNumber(totGazana, 2)}
                    </Cell>
                    <Cell width={COL_BOTH.meters} variant="right" bold>
                      {formatNumber(totMeters, 2)}
                    </Cell>
                  </>
                ) : (
                  <Cell width={COL_SINGLE.qty} variant="right" bold>
                    {formatNumber(singleTotQty, 2)}
                  </Cell>
                )}
                <Cell width={col.rate} bold></Cell>
                <Cell width={col.amount} variant="right" last bold>
                  {formatCurrency(report.totals.amount)}
                </Cell>
              </View>
            );
          })()}
        </View>

        <Text
          style={styles.pageNumber}
          render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`}
          fixed
        />
      </Page>
    </Document>
  );
};
