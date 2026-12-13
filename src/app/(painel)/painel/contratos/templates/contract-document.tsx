import { Document, Font, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { CONTRACT_TYPE_LABELS, GUARANTEE_LABELS, type ContractSnapshot, type ContractType } from "@/lib/contracts";
import { formatDocument, formatPhone } from "@/lib/format";
import { formatBrl } from "@/lib/money";

/*
 * Modelos de contrato (Spec 15). O mesmo componente gera o contrato preenchido e o modelo em branco:
 * sem `data`, cada campo vira uma linha para preencher à mão.
 * Fonte: Helvetica padrão do PDF (WinAnsi), que cobre ç, ã, º e os acentos do português.
 * shortcut: não cobre caracteres fora do Latin-1 (ex.: "→", emojis); embutir uma TTF se aparecerem.
 * D7: texto-base genérico, a revisar com profissional jurídico antes do uso real.
 */

// Sem hifenização automática: ela quebra CPF, nomes e palavras em português ("civ-il").
Font.registerHyphenationCallback((word) => [word]);

const styles = StyleSheet.create({
  page: { paddingTop: 48, paddingBottom: 72, paddingHorizontal: 56, fontFamily: "Helvetica", fontSize: 10.5, lineHeight: 1.5 },
  draft: { fontFamily: "Helvetica-Bold", fontSize: 9, color: "#b42318", textAlign: "center", marginBottom: 12 },
  title: { fontFamily: "Helvetica-Bold", fontSize: 14, textAlign: "center", marginBottom: 18 },
  heading: { fontFamily: "Helvetica-Bold", marginTop: 12, marginBottom: 4 },
  paragraph: { marginBottom: 6, textAlign: "justify" },
  bold: { fontFamily: "Helvetica-Bold" },
  signatures: { marginTop: 36, gap: 28 },
  signature: { borderTopWidth: 0.8, borderTopColor: "#000", paddingTop: 4, width: "70%" },
  // `top` fixo: com `bottom` o react-pdf 4 desenha o rodapé fora da página.
  footer: { position: "absolute", top: 790, left: 56, right: 56, fontSize: 7.5, color: "#555", textAlign: "center" },
});

const BLANK = "______________________";

/** Valor ou linha em branco. */
const v = (value: string | null | undefined, blank = BLANK) => (value ? value : blank);

type Party = ContractSnapshot["owners"][number] & { email?: string; phone?: string };

function qualification(party: Party | undefined) {
  if (!party) {
    return `${BLANK}, nacionalidade ${BLANK}, estado civil ${BLANK}, profissão ${BLANK}, RG nº ${BLANK}, CPF/CNPJ nº ${BLANK}, residente em ${BLANK}`;
  }
  const parts = [
    party.name,
    party.nationality && party.nationality.toLowerCase(),
    party.maritalStatus && party.maritalStatus.toLowerCase(),
    party.profession && party.profession.toLowerCase(),
    party.rg && `RG nº ${party.rg}`,
    `CPF/CNPJ nº ${v(formatDocument(party.document))}`,
    `residente em ${v(party.address)}`,
    party.email && `e-mail ${party.email}`,
    party.phone && `telefone ${formatPhone(party.phone)}`,
  ];
  return parts.filter(Boolean).join(", ");
}

const dateFormat = new Intl.DateTimeFormat("pt-BR", { dateStyle: "long", timeZone: "America/Sao_Paulo" });
const shortDate = (iso: string) => iso.split("-").reverse().join("/");

function Clause({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View wrap={false}>
      <Text style={styles.heading}>{title}</Text>
      <Text style={styles.paragraph}>{children}</Text>
    </View>
  );
}

export function ContractDocument({ type, data }: { type: ContractType; data?: ContractSnapshot }) {
  const isSale = type === "sale";
  const ownerRole = isSale ? "VENDEDOR(A)" : "LOCADOR(A)";
  const otherRole = isSale ? "COMPRADOR(A)" : "LOCATÁRIO(A)";
  const property = data?.property;
  const owners: (Party | undefined)[] = data?.owners.length ? data.owners : [undefined];
  const propertyText = property
    ? `${property.address}, ${property.neighborhood}, ${property.city}/${property.state}` +
      (property.areaM2 ? `, com área de ${property.areaM2} m²` : "") +
      (property.registry ? `, matrícula nº ${property.registry}` : "")
    : `${BLANK}, bairro ${BLANK}, cidade ${BLANK}/UF ____, área de ______ m², matrícula nº ${BLANK}`;

  return (
    <Document title={`Contrato de ${CONTRACT_TYPE_LABELS[type].toLowerCase()}`} author="ImobiPro" language="pt-BR">
      <Page size="A4" style={styles.page}>
        <Text style={styles.draft}>MODELO — REVISAR COM PROFISSIONAL JURÍDICO</Text>
        <Text style={styles.title}>
          {isSale ? "CONTRATO PARTICULAR DE PROMESSA DE COMPRA E VENDA DE IMÓVEL" : "CONTRATO DE LOCAÇÃO DE IMÓVEL"}
        </Text>

        <Text style={styles.heading}>{ownerRole}</Text>
        {owners.map((owner, index) => (
          <Text key={index} style={styles.paragraph}>
            {qualification(owner)}.
          </Text>
        ))}

        <Text style={styles.heading}>{otherRole}</Text>
        <Text style={styles.paragraph}>{qualification(data?.counterparty)}.</Text>

        <Text style={styles.heading}>INTERMEDIAÇÃO</Text>
        <Text style={styles.paragraph}>
          Corretor(a) de imóveis {v(data?.broker.name)}, CRECI nº {v(data?.broker.creci)}.
        </Text>

        <Clause title="CLÁUSULA 1ª — DO OBJETO">
          {isSale
            ? `O(A) VENDEDOR(A) promete vender ao(à) COMPRADOR(A) o imóvel situado em ${propertyText}`
            : `O(A) LOCADOR(A) dá em locação ao(à) LOCATÁRIO(A) o imóvel situado em ${propertyText}`}
          {data ? ` (referência ${data.propertyCode})` : ""}, livre e desembaraçado de ônus.
        </Clause>

        {isSale ? (
          <>
            <Clause title="CLÁUSULA 2ª — DO PREÇO E DA FORMA DE PAGAMENTO">
              O preço total é de {v(data?.type === "sale" ? formatBrl(data.sale.price) : null)}, dos quais{" "}
              {v(data?.type === "sale" ? formatBrl(data.sale.downPayment) || "nenhum valor" : null)} a título de sinal e princípio de
              pagamento. Forma de pagamento: {v(data?.type === "sale" ? data.sale.paymentMethod : null)}.
            </Clause>
            <Clause title="CLÁUSULA 3ª — DA ESCRITURA">
              A escritura definitiva será outorgada no prazo de {v(data?.type === "sale" ? data.sale.deedDeadline : null)}, após a
              quitação do preço, correndo as despesas de escritura e registro por conta do(a) COMPRADOR(A), salvo ajuste diverso.
            </Clause>
            <Clause title="CLÁUSULA 4ª — DA POSSE E DOS TRIBUTOS">
              A posse será transmitida na data da quitação. Até lá, tributos e encargos do imóvel são de responsabilidade do(a)
              VENDEDOR(A); a partir dela, do(a) COMPRADOR(A).
            </Clause>
          </>
        ) : (
          <>
            <Clause title="CLÁUSULA 2ª — DO PRAZO">
              A locação vigora por {v(data?.type === "rent" ? `${data.rent.termMonths} meses` : null, "______ meses")}, com início em{" "}
              {v(data?.type === "rent" ? shortDate(data.rent.startDate) : null, "____/____/______")}, destinando-se o imóvel a uso
              residencial, salvo ajuste diverso.
            </Clause>
            <Clause title="CLÁUSULA 3ª — DO ALUGUEL E DO REAJUSTE">
              O aluguel mensal é de {v(data?.type === "rent" ? formatBrl(data.rent.monthlyRent) : null)}, com vencimento todo dia{" "}
              {v(data?.type === "rent" ? data.rent.dueDay : null, "____")} de cada mês, reajustado a cada 12 meses pelo índice{" "}
              {v(data?.type === "rent" ? data.rent.adjustmentIndex : null)}.
            </Clause>
            <Clause title="CLÁUSULA 4ª — DA GARANTIA">
              Garantia locatícia: {v(data?.type === "rent" ? GUARANTEE_LABELS[data.rent.guarantee] : null)}
              {data?.type === "rent" && data.rent.deposit ? `, no valor de ${formatBrl(data.rent.deposit)}` : ""}, nos termos da
              Lei nº 8.245/1991.
            </Clause>
            <Clause title="CLÁUSULA 5ª — DOS ENCARGOS E DA CONSERVAÇÃO">
              Além do aluguel, cabem ao(à) LOCATÁRIO(A) as despesas ordinárias de condomínio, consumo de água, energia e gás, e a
              conservação do imóvel, que deverá ser devolvido no estado em que foi recebido, salvo o desgaste natural do uso.
            </Clause>
          </>
        )}

        <Clause title={`CLÁUSULA ${isSale ? "5ª" : "6ª"} — DO FORO`}>
          Fica eleito o foro da comarca de {v(data?.forum)} para dirimir as questões oriundas deste contrato.
        </Clause>

        <View wrap={false}>
        <Text style={[styles.paragraph, { marginTop: 18 }]}>
          {v(data?.signingCity)}, {data ? dateFormat.format(new Date(data.generatedAt)) : "____ de ______________ de ______"}.
        </Text>

        <View style={styles.signatures}>
          {owners.map((owner, index) => (
            <Text key={index} style={styles.signature}>
              {ownerRole}: {owner?.name ?? ""}
            </Text>
          ))}
          <Text style={styles.signature}>
            {otherRole}: {data?.counterparty.name ?? ""}
          </Text>
          <Text style={styles.signature}>Testemunha 1 — nome e CPF:</Text>
          <Text style={styles.signature}>Testemunha 2 — nome e CPF:</Text>
        </View>
        </View>

        <View style={styles.footer} fixed>
          <Text>
            Documento gerado pelo ImobiPro. Não constitui assinatura digital nem validação jurídica. MODELO — REVISAR COM
            PROFISSIONAL JURÍDICO.{data ? ` Modelo ${data.templateVersion}.` : ""}
          </Text>
          <Text render={({ pageNumber, totalPages }) => `Página ${pageNumber} de ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}
