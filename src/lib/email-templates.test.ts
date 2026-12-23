import { escapeHtml, renderNotificationEmail, toSubject } from "./email-templates";
import { isEmailEnabled, isNotificationKind, NOTIFICATION_TYPES, typesFor } from "./notification-types";

const site = "https://imobpro.com.br/";

describe("escapeHtml e toSubject", () => {
  it("escapa os caracteres de HTML", () => {
    expect(escapeHtml(`<script>alert("x")</script> & 'y'`)).toBe(
      "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;y&#39;",
    );
  });

  it("assunto numa linha só (sem injeção de cabeçalho)", () => {
    expect(toSubject("Novo interessado\r\nBcc: alguem@x.com")).toBe("Novo interessado Bcc: alguem@x.com");
  });
});

describe("renderNotificationEmail", () => {
  it("nome digitado por visitante sai escapado no HTML", () => {
    const { html, text } = renderNotificationEmail({
      type: "new_lead",
      title: "Novo interessado: <b>Ana</b> – IMV-0001",
      link: "/painel/interessados/abc",
      siteUrl: site,
    });
    expect(html).toContain("&lt;b&gt;Ana&lt;/b&gt;");
    expect(html).not.toContain("<b>Ana</b>");
    expect(text).toContain("https://imobpro.com.br/painel/interessados/abc");
  });

  it("link externo ou sem barra cai na página padrão do público", () => {
    const broker = renderNotificationEmail({ type: "new_lead", title: "x", link: "//evil.com", siteUrl: site });
    expect(broker.text).toContain("Abrir: https://imobpro.com.br/painel/notificacoes");
    const owner = renderNotificationEmail({ type: "status_changed", title: "x", link: null, siteUrl: site });
    expect(owner.text).toContain("Abrir: https://imobpro.com.br/portal\n");
    expect(owner.text).toContain("/portal/notificacoes#preferencias");
  });
});

describe("tipos e preferências", () => {
  it("padrão de e-mail (D4): contrato gerado desligado, o resto ligado", () => {
    expect(isEmailEnabled("contract_generated", undefined)).toBe(false);
    expect(isEmailEnabled("new_lead", undefined)).toBe(true);
    expect(isEmailEnabled("new_lead", false)).toBe(false);
  });

  it("cada tipo pertence a um público só", () => {
    expect(typesFor("owner")).toEqual(["status_changed"]);
    expect([...typesFor("broker"), ...typesFor("owner")].sort()).toEqual([...NOTIFICATION_TYPES].sort());
  });

  it("valida o tipo vindo do cliente", () => {
    expect(isNotificationKind("new_lead")).toBe(true);
    expect(isNotificationKind("drop table")).toBe(false);
    expect(isNotificationKind(undefined)).toBe(false);
  });
});
