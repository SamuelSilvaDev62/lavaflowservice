"""Run against a local, disposable LavaFlow with the showcase migration and two businesses.

Install Python Playwright and Chromium. Set LAVAFLOW_TEST_URL, LAVAFLOW_TEST_SLUG,
LAVAFLOW_TEST_OTHER_SLUG, LAVAFLOW_TEST_EMAIL, LAVAFLOW_TEST_PASSWORD and
LAVAFLOW_TEST_LEGACY_SERVICE (an active, fixed-price service without details).
LAVAFLOW_CHROMIUM_PATH is optional. The test creates a service and three real test bookings.
"""
import os
import re
from urllib.parse import urlsplit
from uuid import uuid4

from playwright.sync_api import expect, sync_playwright


def run():
    origin = os.environ["LAVAFLOW_TEST_URL"].rstrip("/")
    if urlsplit(origin).hostname not in ("localhost", "127.0.0.1", "::1"):
        raise ValueError("Use the disposable local booking server.")
    slug = os.environ["LAVAFLOW_TEST_SLUG"]
    other = os.environ["LAVAFLOW_TEST_OTHER_SLUG"]
    legacy = os.environ["LAVAFLOW_TEST_LEGACY_SERVICE"]
    name = f"Lavagem detalhada {uuid4().hex[:8]}"
    description = "Uma lavagem para quem quer cuidar dos detalhes."
    revised = "Uma limpeza mais cuidadosa para o seu carro."
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("LAVAFLOW_CHROMIUM_PATH"),
                                     args=["--disable-gpu", "--no-zygote"])
        mobile = dict(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True,
                      device_scale_factor=2, locale="pt-BR", timezone_id="America/Sao_Paulo")
        owner, guest = [browser.new_context(**mobile).new_page() for _ in range(2)]
        for page in [owner, guest]:
            page.on("pageerror", lambda exc: errors.append(str(exc)))
            page.route("https://**/*", lambda route: route.abort())

        def visit(shop=slug):
            guest.goto(f"{origin}/agendar/{shop}")
            expect(guest.get_by_role("heading", name="Escolha o serviço")).to_be_visible()

        owner.goto(origin + "/auth")
        owner.locator("input[type=email]").fill(os.environ["LAVAFLOW_TEST_EMAIL"])
        owner.locator("input[type=password]").fill(os.environ["LAVAFLOW_TEST_PASSWORD"])
        owner.locator("button[type=submit]").filter(has_text="Entrar").click()
        owner.wait_for_url("**/dashboard")
        owner.goto(origin + "/configuracoes")
        owner.get_by_role("tab", name="Serviços", exact=True).click()
        owner.get_by_label("Nome do serviço").fill(name)
        owner.get_by_label("Categoria", exact=True).fill("Lavagem")
        owner.get_by_label("Preço padrão (R$)", exact=True).fill("80")
        owner.get_by_label("Duração (min)").fill("45")
        owner.get_by_text("Preços por porte", exact=True).click()
        for size, value in [("Pequeno", "60"), ("Grande", "120")]:
            owner.get_by_label(f"{size} (R$)").fill(value)
        owner.get_by_role("button", name="Usar sugestões para este serviço").click()
        expect(owner.get_by_text("Dúvidas sobre o serviço", exact=False)).to_have_count(0)
        for item, answer in [("Aspiração interna", "incluso"), ("Limpeza das rodas", "incluso"),
                             ("Higienização dos bancos", "extra")]:
            owner.get_by_label(item, exact=True).select_option(answer)
        expect(owner.get_by_label("Descrição curta")).to_have_value("Para quem quer uma limpeza mais cuidadosa do veículo.")
        owner.get_by_label("Descrição curta").fill(description)
        owner.get_by_role("button", name="Salvar e ver prévia", exact=True).click()
        owner.get_by_role("button", name="Voltar a editar a descrição").click()
        expect(owner.get_by_label("Higienização dos bancos", exact=True)).to_have_value("extra")
        expect(owner.get_by_label("Duração (min)")).to_have_value("45")
        draft_description = description + " Confira o que está incluso."
        owner.get_by_label("Descrição curta").fill(draft_description)
        owner.get_by_role("button", name="Salvar e ver prévia", exact=True).click()
        preview = owner.locator("form").get_by_role("article", name=name)
        expect(preview.get_by_text("O preço varia conforme o porte")).to_be_visible()
        owner.get_by_label("Porte do veículo").select_option("pequeno")
        preview.get_by_text("Ver detalhes").click()
        assert "cantos das portas" not in preview.inner_text()
        expect(preview.get_by_text("Dúvidas comuns")).to_have_count(0)
        preview_text = preview.inner_text()
        entry = owner.get_by_role("article", name=name).filter(has=owner.get_by_role("button", name="Editar"))
        expect(entry.get_by_text("Rascunho", exact=True)).to_be_visible()
        visit()
        card = guest.get_by_role("article", name=name)
        expect(card).to_have_count(0)

        def confirm():
            # Consecutive draft saves should carry the new revision forward without reopening.
            owner.get_by_role("button", name="Salvar serviço").click()
            expect(entry.get_by_text(re.compile("rascunho", re.I))).to_have_count(0)

        confirm()
        visit()
        expect(card.get_by_role("button", name="Escolher e ver horários")).to_be_disabled()
        guest.get_by_label("Porte do veículo").select_option("pequeno")
        card.get_by_text("Ver detalhes").click()
        assert card.inner_text() == preview_text
        entry.get_by_role("button", name="Editar").click()
        owner.get_by_label("Descrição curta").fill(revised)
        owner.get_by_role("button", name="Salvar e ver prévia").click()
        expect(entry.get_by_text("Alterações em rascunho")).to_be_visible()
        visit()
        expect(card.get_by_text(draft_description)).to_be_visible()
        visit(other)
        expect(card).to_have_count(0)
        confirm()

        for index, (service, size, amount) in enumerate([(name, "pequeno", 60), (name, "grande", 120), (legacy, "", None)]):
            visit()
            choice = guest.get_by_role("article", name=service, exact=True)
            if size:
                expect(choice.get_by_text(revised)).to_be_visible()
                guest.get_by_label("Porte do veículo").select_option(size)
                expect(choice.get_by_text(re.compile(rf"R\$\s*{amount},00"))).to_be_visible()
            else:
                expect(choice.get_by_text("Ver detalhes")).to_have_count(0)
            choose = choice.get_by_role("button", name="Escolher e ver horários")
            choose.click()
            guest.get_by_role("button", name="Voltar").click()
            expect(guest.get_by_label("Porte do veículo")).to_have_value(size)
            choose.click()
            guest.locator("td button:not([disabled])").nth(1).click()
            guest.get_by_role("button", name=re.compile(r"\d{2}:\d{2}")).and_(
                guest.locator("button:enabled")).first.click()
            guest.get_by_role("button", name="Continuar").click()
            price_row = guest.get_by_text("Valor", exact=True).locator("..")
            quoted = price_row.locator("span").last.inner_text()
            if amount is not None:
                assert re.search(rf"R\$\s*{amount},00", quoted)
            guest.get_by_placeholder("Como podemos te chamar?").fill(f"Teste vitrine {index}")
            guest.get_by_placeholder("(11) 99999-9999").fill(f"3599000{uuid4().int % 10000:04d}")
            guest.get_by_role("button", name="Confirmar", exact=True).click()
            expect(guest.get_by_role("heading", name="Tudo certo!")).to_be_visible()
            expect(guest.get_by_text(quoted, exact=False)).to_be_visible()
            assert guest.evaluate("document.documentElement.scrollWidth <= innerWidth")
        assert owner.evaluate("document.documentElement.scrollWidth <= innerWidth")
        assert not errors, errors
        print("PASS mobile editor, draft, published preview, tenant isolation and three bookings")
        browser.close()


if __name__ == "__main__":
    run()
