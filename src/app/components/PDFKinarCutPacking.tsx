import React from 'react';
import { Page, Text, View, Document, StyleSheet } from '@react-pdf/renderer';
import { Organization } from '../services/organizationService';
import { KinarCutPackingReport } from '../services/dashboardService';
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
    fontSize: 10,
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
    padding: 5,
    fontSize: 9,
    borderRightWidth: 1,
    borderRightColor: BORDER,
    textAlign: 'center',
  },
  cellLeft: {
    padding: 5,
    fontSize: 9,
    borderRightWidth: 1,
    borderRightColor: BORDER,
    textAlign: 'left',
  },
  cellRight: {
    padding: 5,
    fontSize: 9,
    borderRightWidth: 1,
    borderRightColor: BORDER,
    textAlign: 'right',
  },
  cellLast: { padding: 5, fontSize: 9, textAlign: 'right' },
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

const COL = {
  sr: '5%',
  date: '11%',
  party: '22%',
  invoice: '12%',
  doNo: '11%',
  lotNo: '11%',
  qty: '10%',
  price: '7%',
  total: '11%',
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

export const PDFKinarCutPacking = ({
  report,
  org,
  partyName = 'All Parties',
}: {
  report: KinarCutPackingReport;
  org: Organization;
  partyName?: string;
}) => {
  const companyName = org?.name || 'SHAN DYEING';
  const printDate = getPrintDateTime();
  const title = report.type === 'packing' ? 'Packing Report' : 'Kinar Cut Report';

  return (
    <Document title={title}>
      <Page size="A4" orientation="portrait" style={styles.page}>
        <View style={styles.brandingBar}>
          <View>
            <Text style={styles.companyName}>{companyName}</Text>
            {org?.address ? <Text style={styles.companyDetail}>{org.address}</Text> : null}
            {org?.phone ? <Text style={styles.companyDetail}>Tel: {org.phone}</Text> : null}
          </View>
          <View style={styles.titleBlock}>
            <Text style={styles.reportTitle}>{title}</Text>
            <Text style={styles.metaText}>Print: {printDate}</Text>
          </View>
        </View>

        <View style={styles.infoRow}>
          <Text style={{ fontSize: 8, fontWeight: 'bold' }}>
            From: {report.fromDate ? formatReportDate(report.fromDate) : '—'}
          </Text>
          <Text style={{ fontSize: 8, fontWeight: 'bold' }}>
            To: {report.toDate ? formatReportDate(report.toDate) : '—'}
          </Text>
          <Text style={{ fontSize: 8, fontWeight: 'bold' }}>
            Party: {partyName}
          </Text>
        </View>

        <View style={styles.table}>
          <View style={[styles.tableRow, styles.tableHeader]} fixed>
            <Cell width={COL.sr} bold>#</Cell>
            <Cell width={COL.date} bold>Date</Cell>
            <Cell width={COL.party} variant="left" bold>Party Name</Cell>
            <Cell width={COL.invoice} bold>Invoice No</Cell>
            <Cell width={COL.doNo} bold>DO No</Cell>
            <Cell width={COL.lotNo} bold>Lot No</Cell>
            <Cell width={COL.qty} variant="right" bold>Qty</Cell>
            <Cell width={COL.price} variant="right" bold>Price</Cell>
            <Cell width={COL.total} variant="right" last bold>Total</Cell>
          </View>

          {report.data.map((row, idx) => (
            <View
              key={`${row.invoiceNo}-${idx}`}
              style={[styles.tableRow, idx % 2 === 1 ? styles.rowAlt : {}]}
              wrap={false}
            >
              <Cell width={COL.sr}>{String(idx + 1)}</Cell>
              <Cell width={COL.date}>{formatReportDate(row.date)}</Cell>
              <Cell width={COL.party} variant="left">{row.partyName}</Cell>
              <Cell width={COL.invoice}>{String(row.invoiceNo)}</Cell>
              <Cell width={COL.doNo}>{String(row.doNo || row.challanNo || '—')}</Cell>
              <Cell width={COL.lotNo}>{String(row.lotNo || '—')}</Cell>
              <Cell width={COL.qty} variant="right">{formatNumber(row.qty, 2)}</Cell>
              <Cell width={COL.price} variant="right">{formatNumber(row.price, 2)}</Cell>
              <Cell width={COL.total} variant="right" last>{formatCurrency(row.total)}</Cell>
            </View>
          ))}

          <View style={[styles.tableRow, styles.tableFooter]} wrap={false}>
            <Cell width={COL.sr} bold></Cell>
            <Cell width={COL.date} bold>TOTAL</Cell>
            <Cell width={COL.party} variant="left" bold>{`${report.data.length} Invoices`}</Cell>
            <Cell width={COL.invoice} bold></Cell>
            <Cell width={COL.doNo} bold></Cell>
            <Cell width={COL.lotNo} bold></Cell>
            <Cell width={COL.qty} variant="right" bold>
              {formatNumber(report.totals.totalQty, 2)}
            </Cell>
            <Cell width={COL.price} bold></Cell>
            <Cell width={COL.total} variant="right" last bold>
              {formatCurrency(report.totals.totalAmount)}
            </Cell>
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
