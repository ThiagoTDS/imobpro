import { Document, Font, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { formatCell, type Report } from "../data-access/reports";

// Sem hifenização automática (quebra nomes e códigos).
Font.registerHyphenationCallback((word) => [word]);

const styles = StyleSheet.create({
  page: { paddingTop: 36, paddingBottom: 48, paddingHorizontal: 32, fontFamily: "Helvetica", fontSize: 8 },
  title: { fontFamily: "Helvetica-Bold", fontSize: 14, marginBottom: 4 },
  meta: { color: "#444", marginBottom: 2 },
  summary: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginVertical: 10 },
  summaryItem: { borderWidth: 0.5, borderColor: "#bbb", padding: 4, minWidth: 110 },
  row: { flexDirection: "row", borderBottomWidth: 0.5, borderBottomColor: "#ddd", paddingVertical: 3 },
  head: { fontFamily: "Helvetica-Bold", backgroundColor: "#f1f1f1" },
  cell: { flex: 1, paddingHorizontal: 3 },
  right: { textAlign: "right" },
  // `top` fixo: com `bottom` o react-pdf 4 desenha o rodapé fora da página.
  footer: { position: "absolute", top: 565, left: 32, right: 32, fontSize: 7, color: "#666", textAlign: "center" },
});

const generatedFormat = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });

/** PDF de qualquer relatório: cabeçalho (nome, corretor, filtros, geração), resumo e tabela paginada. */
export function ReportPdf({ report, brokerName, generatedAt }: { report: Report; brokerName: string; generatedAt: Date }) {
  const isRight = (kind: string) => kind === "money" || kind === "number";
  return (
    <Document title={report.title} author="ImobiPro" language="pt-BR">
      <Page size="A4" orientation="landscape" style={styles.page}>
        <Text style={styles.title}>{report.title}</Text>
        <Text style={styles.meta}>
          Corretor(a): {brokerName}. Gerado em {generatedFormat.format(generatedAt)}.
        </Text>
        <Text style={styles.meta}>Filtros: {report.filters.map(([label, value]) => `${label}: ${value}`).join(" · ") || "nenhum"}</Text>
        <View style={styles.summary}>
          {report.summary.map(([label, value]) => (
            <View key={label} style={styles.summaryItem}>
              <Text>{label}</Text>
              <Text style={{ fontFamily: "Helvetica-Bold" }}>{value}</Text>
            </View>
          ))}
        </View>
        {report.notes.map((note) => (
          <Text key={note} style={styles.meta}>
            {note}
          </Text>
        ))}
        {report.truncated && <Text style={styles.meta}>Resultado truncado: use filtros para reduzir.</Text>}

        <View style={[styles.row, styles.head, { marginTop: 8 }]} fixed>
          {report.columns.map((column) => (
            <Text key={column.key} style={[styles.cell, isRight(column.kind) ? styles.right : {}]}>
              {column.label}
            </Text>
          ))}
        </View>
        {report.rows.length === 0 && <Text style={{ marginTop: 8 }}>Nenhum registro com estes filtros.</Text>}
        {report.rows.map((row, index) => (
          <View key={index} style={styles.row} wrap={false}>
            {report.columns.map((column) => (
              <Text key={column.key} style={[styles.cell, isRight(column.kind) ? styles.right : {}]}>
                {formatCell(row[column.key], column.kind)}
              </Text>
            ))}
          </View>
        ))}

        <Text style={styles.footer} fixed render={({ pageNumber, totalPages }) => `ImobiPro · ${report.title} · Página ${pageNumber} de ${totalPages}`} />
      </Page>
    </Document>
  );
}
