import { Page, Text, View, Document, StyleSheet } from '@react-pdf/renderer';
import { Organization } from '../services/organizationService';
import { CompletedLotsReport } from '../services/dashboardService';
import {
  formatMeters,
  formatReportDate,
  getPrintDateTime,
} from '../utils/completedLotsUtils';

const GRAY_HEADER = '#d9d9d9';
const GRAY_ALT = '#f5f5f5';
const BORDER = '#000000';

const styles = StyleSheet.create({
  page: {
    paddingTop: 18,
    paddingBottom: 36,
    paddingHorizontal: 16,
    fontFamily: 'Helvetica',
    fontSize: 9.5,
    color: '#000',
  },
  brandingBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: GRAY_HEADER,
    borderWidth: 1,
    borderColor: BORDER,
    padding: 8,
    marginBottom: 6,
  },
  companyName: {
    fontSize: 18,
    fontWeight: 'bold',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  companyDetail: { fontSize: 9, color: '#333', marginTop: 1 },
  titleBlock: { alignItems: 'flex-end' },
  reportTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  metaText: { fontSize: 9, color: '#444', marginTop: 2 },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: BORDER,
    padding: 5,
    marginBottom: 6,
    backgroundColor: '#fafafa',
  },
  table: { borderWidth: 1, borderColor: BORDER },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
    minHeight: 16,
  },
  tableHeader: { backgroundColor: GRAY_HEADER, fontWeight: 'bold' },
  tableFooter: { backgroundColor: GRAY_HEADER, fontWeight: 'bold' },
  cell: {
    padding: 2.5,
    fontSize: 8,
    borderRightWidth: 1,
    borderRightColor: BORDER,
    textAlign: 'center',
  },
  cellLeft: {
    padding: 2.5,
    fontSize: 8,
    borderRightWidth: 1,
    borderRightColor: BORDER,
    textAlign: 'left',
  },
  cellRight: {
    padding: 2.5,
    fontSize: 8,
    borderRightWidth: 1,
    borderRightColor: BORDER,
    textAlign: 'right',
  },
  cellLast: { padding: 2.5, fontSize: 8, textAlign: 'right' },
  rowAlt: { backgroundColor: GRAY_ALT },
  summaryBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderTopWidth: 0,
    borderColor: BORDER,
    backgroundColor: GRAY_HEADER,
    padding: 6,
    marginTop: 0,
  },
  summaryItem: { fontSize: 9, fontWeight: 'bold' },
  grandTotal: {
    marginTop: 6,
    borderWidth: 1,
    borderColor: BORDER,
    padding: 6,
    backgroundColor: '#ececec',
  },
  grandRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 2 },
  pageNumber: {
    position: 'absolute',
    bottom: 14,
    left: 0,
    right: 0,
    textAlign: 'center',
    fontSize: 8,
    color: '#666',
  },
});

const COL = {
  year: '4%',
  lot: '8%',
  bilty: '8%',
  date: '8%',
  quality: '16%',
  than: '5%',
  in: '7%',
  out: '7%',
  total: '7%',
  do: '7%',
  kwapsi: '7%',
  balance: '7%',
  diff: '5%',
  pct: '4%',
};

const COL_INCOMPLETE = {
  year: '3%',
  party: '13%',
  lot: '6%',
  bilty: '6%',
  date: '6%',
  quality: '12%',
  than: '4%',
  in: '7%',
  out: '7%',
  total: '7%',
  do: '6%',
  kwapsi: '6%',
  balance: '7%',
  diff: '6%',
  pct: '4%',
};

const Cell = ({
  children,
  width,
  variant = 'center',
  last = false,
  bold = false,
  color,
}: {
  children: string;
  width: string;
  variant?: 'center' | 'left' | 'right';
  last?: boolean;
  bold?: boolean;
  color?: string;
}) => {
  const base =
    variant === 'left' ? styles.cellLeft : variant === 'right' ? styles.cellRight : styles.cell;
  return (
    <Text
      style={[
        last ? styles.cellLast : base,
        { width },
        bold ? { fontWeight: 'bold' } : {},
        color ? { color } : {},
      ]}
    >
      {children}
    </Text>
  );
};

const pctColor = (pct: number) => (pct > 0 ? '#15803d' : pct < 0 ? '#dc2626' : '#000');

export const PDFCompletedLots = ({
  report,
  org,
  reportType = 'completed',
}: {
  report: CompletedLotsReport;
  org: Organization;
  reportType?: 'completed' | 'incomplete' | 'all';
}) => {
  const companyName = org?.name || 'SHAN DYEING';
  const printDate = getPrintDateTime();
  const col = reportType === 'incomplete' ? COL_INCOMPLETE : COL;

  const totals = report.lots.reduce(
    (acc, lot) => {
      acc.than += Number(lot.than || 0);
      acc.metersIn += Number(lot.metersIn || 0);
      acc.metersOut += Number(lot.metersOut || 0);
      acc.totalMeters += Number(lot.totalMeters || 0);
      acc.doQty += Number(lot.doQty || 0);
      acc.kWapsi += Number(lot.kWapsi || 0);
      acc.balance += Number(lot.balance || 0);
      acc.diff += Number(lot.metersIn || 0) - Number(lot.metersOut || 0);
      return acc;
    },
    {
      than: 0,
      metersIn: 0,
      metersOut: 0,
      totalMeters: 0,
      doQty: 0,
      kWapsi: 0,
      balance: 0,
      diff: 0,
    }
  );
  const overallPct = totals.metersIn > 0
    ? parseFloat((((totals.metersOut - totals.metersIn) / totals.metersIn) * 100).toFixed(2))
    : 0;

  return (
    <Document title={`${reportType === 'incomplete' ? 'Incomplete' : 'Completed'} Lots - ${report.party.name}`}>
      <Page size="A4" orientation="landscape" style={styles.page}>
        <View style={styles.brandingBar}>
          <View>
            <Text style={styles.companyName}>{companyName}</Text>
            {org?.address ? <Text style={styles.companyDetail}>{org.address}</Text> : null}
            {org?.phone ? <Text style={styles.companyDetail}>Tel: {org.phone}</Text> : null}
          </View>
          <View style={styles.titleBlock}>
            <Text style={styles.reportTitle}>
              {reportType === 'incomplete' ? 'Incomplete' : 'Completed'} Lots Report
            </Text>
            <Text style={styles.metaText}>Print Date: {printDate}</Text>
          </View>
        </View>

        <View style={styles.infoRow}>
          <Text style={{ fontSize: 7, fontWeight: 'bold' }}>
            Party: {report.party.name}
          </Text>
          <Text style={{ fontSize: 7 }}>
            Period:{' '}
            {report.fromDate && report.toDate
              ? `${formatReportDate(report.fromDate)} — ${formatReportDate(report.toDate)}`
              : 'All Dates'}
          </Text>
        </View>

        <View style={styles.table}>
          <View style={[styles.tableRow, styles.tableHeader]} fixed>
            <Cell width={col.year} bold>Yr</Cell>
            {reportType === 'incomplete' && <Cell width={COL_INCOMPLETE.party} variant="left" bold>Party</Cell>}
            <Cell width={col.lot} bold>Lot No</Cell>
            <Cell width={col.bilty} bold>Bilty No</Cell>
            <Cell width={col.date} bold>Date</Cell>
            <Cell width={col.quality} variant="left" bold>Raw Quality</Cell>
            <Cell width={col.than} bold>Than</Cell>
            <Cell width={col.in} variant="right" bold>Meters In</Cell>
            <Cell width={col.out} variant="right" bold>Meters Out</Cell>
            <Cell width={col.total} variant="right" bold>Ready Mtr</Cell>
            <Cell width={col.do} variant="right" bold>D.O</Cell>
            <Cell width={col.kwapsi} variant="right" bold>K-Wapsi</Cell>
            <Cell width={col.balance} variant="right" bold>Balance</Cell>
            <Cell width={col.diff} variant="right" bold>In-Out</Cell>
            <Cell width={col.pct} variant="right" last bold>%</Cell>
          </View>

          {report.lots.map((lot, idx) => (
            <View key={`${lot.lotNo}-${idx}`} style={[styles.tableRow, idx % 2 === 1 ? styles.rowAlt : {}]} wrap={false}>
              <Cell width={col.year}>{String(lot.year)}</Cell>
              {reportType === 'incomplete' && (
                <Cell width={COL_INCOMPLETE.party} variant="left" bold>{lot.partyName || '—'}</Cell>
              )}
              <Cell width={col.lot} bold>{lot.lotNo}</Cell>
              <Cell width={col.bilty}>{lot.biltyNo}</Cell>
              <Cell width={col.date}>{formatReportDate(lot.date)}</Cell>
              <Cell width={col.quality} variant="left" bold color="#6b21a8">{lot.quality}</Cell>
              <Cell width={col.than}>{String(lot.than)}</Cell>
              <Cell width={col.in} variant="right">{formatMeters(lot.metersIn)}</Cell>
              <Cell width={col.out} variant="right">{formatMeters(lot.metersOut)}</Cell>
              <Cell width={col.total} variant="right" bold>{formatMeters(lot.totalMeters)}</Cell>
              <Cell width={col.do} variant="right">{formatMeters(lot.doQty)}</Cell>
              <Cell width={col.kwapsi} variant="right">{formatMeters(lot.kWapsi)}</Cell>
              <Cell width={col.balance} variant="right">{formatMeters(lot.balance)}</Cell>
              <Cell width={col.diff} variant="right" bold>{formatMeters(lot.metersIn - lot.metersOut)}</Cell>
              <Cell width={col.pct} variant="right" last bold color={pctColor(lot.percentage)}>
                {lot.percentage > 0 ? `+${lot.percentage}` : String(lot.percentage)}%
              </Cell>
            </View>
          ))}

          <View style={[styles.tableRow, styles.tableFooter]} wrap={false}>
            <Cell width={col.year} bold>TOTAL</Cell>
            {reportType === 'incomplete' && <Cell width={COL_INCOMPLETE.party} bold></Cell>}
            <Cell width={col.lot} bold></Cell>
            <Cell width={col.bilty} bold></Cell>
            <Cell width={col.date} bold></Cell>
            <Cell width={col.quality} bold></Cell>
            <Cell width={col.than} bold>{String(totals.than)}</Cell>
            <Cell width={col.in} variant="right" bold>{formatMeters(totals.metersIn)}</Cell>
            <Cell width={col.out} variant="right" bold>{formatMeters(totals.metersOut)}</Cell>
            <Cell width={col.total} variant="right" bold>{formatMeters(totals.totalMeters)}</Cell>
            <Cell width={col.do} variant="right" bold>{formatMeters(totals.doQty)}</Cell>
            <Cell width={col.kwapsi} variant="right" bold>{formatMeters(totals.kWapsi)}</Cell>
            <Cell width={col.balance} variant="right" bold>{formatMeters(totals.balance)}</Cell>
            <Cell width={col.diff} variant="right" bold>{formatMeters(totals.diff)}</Cell>
            <Cell width={col.pct} variant="right" last bold color={pctColor(overallPct)}>
              {overallPct > 0 ? `+${overallPct}` : String(overallPct)}%
            </Cell>
          </View>
        </View>

        <View style={styles.summaryBar} wrap={false}>
          <Text style={styles.summaryItem}>Total Lots: {report.summary.totalLots}</Text>
          <Text style={styles.summaryItem}>Bundles: {formatMeters(report.summary.totalBundles)}</Text>
          <Text style={styles.summaryItem}>Meters In: {formatMeters(report.summary.totalMetersIn)}</Text>
          <Text style={styles.summaryItem}>Meters Out: {formatMeters(report.summary.totalMetersOut)}</Text>
          <Text style={styles.summaryItem}>
            Balance : {formatMeters(report.summary.totalMetersIn - report.summary.totalMetersOut)}
          </Text>
        </View>
        <View style={styles.grandTotal} wrap={false}>
          <View style={styles.grandRow}>
            <Text style={{ fontWeight: 'bold' }}>Grand Totals</Text>
            <Text />
          </View>
          <View style={styles.grandRow}>
            <Text>Bundles: {formatMeters(report.summary.totalBundles)}</Text>
            <Text>Meters In: {formatMeters(report.summary.totalMetersIn)}</Text>
          </View>
          <View style={styles.grandRow}>
            <Text>Meters Out: {formatMeters(report.summary.totalMetersOut)}</Text>
            {reportType !== 'incomplete' ? (
              <Text style={{ color: pctColor(-report.summary.productionDifference) }}>
                Difference: {formatMeters(report.summary.productionDifference)}
              </Text>
            ) : (
              <Text />
            )}
          </View>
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
