"""Fabrique les classeurs d'essai (faux contenu) avec openpyxl, indépendamment des bibliothèques testées.

Sortie : tests/fixtures/ (racine du projet) et public/essais/ (pour les ouvrir depuis le prototype).
Les résultats attendus des formules sont écrits à la main dans tests/attendus.ts.
"""
from pathlib import Path
import shutil

from openpyxl import Workbook
from openpyxl.chart import BarChart, LineChart, PieChart, Reference
from openpyxl.chart.data_source import AxDataSource, StrRef
from openpyxl.comments import Comment
from openpyxl.formatting.rule import CellIsRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.workbook.defined_name import DefinedName
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.worksheet.table import Table, TableStyleInfo

ICI = Path(__file__).resolve().parent


def categories_texte(graphique, feuille, plage):
    """Comme Excel : des catégories en texte sont une référence de texte (openpyxl en fait des nombres)."""
    for serie in graphique.series:
        serie.cat = AxDataSource(strRef=StrRef(f=f"'{feuille}'!{plage}"))
SORTIES = [ICI / "../../../tests/fixtures", ICI / "../public/essais"]
EUROS = '#,##0.00\\ "€"'
trait = Side(style="thin", color="888888")
cadre = Border(left=trait, right=trait, top=trait, bottom=trait)


def budget():
    wb = Workbook()
    ws = wb.active
    ws.title = "Budget"
    ws["A1"] = "Budget de l'association"
    ws["A1"].font = Font(bold=True, size=14)
    ws.merge_cells("A1:E1")
    entetes = ["Poste", "Catégorie", "Quantité", "Prix unitaire", "Total"]
    for i, t in enumerate(entetes, start=1):
        c = ws.cell(row=3, column=i, value=t)
        c.font = Font(bold=True)
        c.fill = PatternFill("solid", fgColor="D9E8D0")
        c.border = cadre
    lignes = [
        ("Graines", "Jardin", 12, 2.5),
        ("Terreau", "Jardin", 8, 6.9),
        ("Arrosoir", "Matériel", 2, 14.99),
        ("Affiches", "Communication", 50, 0.4),
        ("Goûter", "Fête", 1, 85),
    ]
    for r, (poste, cat, qte, prix) in enumerate(lignes, start=4):
        ws.cell(row=r, column=1, value=poste)
        ws.cell(row=r, column=2, value=cat).alignment = Alignment(horizontal="center")
        ws.cell(row=r, column=3, value=qte)
        ws.cell(row=r, column=4, value=prix).number_format = EUROS
        e = ws.cell(row=r, column=5, value=f"=C{r}*D{r}")
        e.number_format = EUROS
        for col in range(1, 6):
            ws.cell(row=r, column=col).border = cadre
    ws["E8"].font = Font(color="C00000")
    calculs = [
        (10, "Total", "=SUM(E4:E8)", EUROS),
        (11, "Moyenne", "=ROUND(AVERAGE(E4:E8),2)", EUROS),
        (12, "Maximum", "=MAX(E4:E8)", EUROS),
        (13, "Minimum", "=MIN(E4:E8)", EUROS),
        (14, "Nombre de postes", "=COUNT(C4:C8)", None),
        (15, "Dépenses du jardin", '=SUMIF(B4:B8,"Jardin",E4:E8)', EUROS),
        (16, "Postes du jardin", '=COUNTIF(B4:B8,"Jardin")', None),
        (17, "Budget dépassé ?", '=IF(E10>200,"oui","non")', None),
        (18, "Part du jardin", "=E15/E10", "0%"),
        (19, "Prix des graines", '=VLOOKUP("Graines",A4:E8,4,FALSE)', EUROS),
        (20, "Division impossible", '=IFERROR(1/0,"impossible")', None),
        (21, "Remise (autre feuille)", "=ROUND(Tarifs!B2*E10,2)", EUROS),
        (22, "Date de la réunion", "=DATE(2026,12,1)", "dd/mm/yyyy"),
        (23, "Année", "=YEAR(E22)", None),
        (24, "Code", "=UPPER(LEFT(A4,3))", None),
        (25, "Texte assemblé", '=CONCATENATE(A4," et ",A5)', None),
        (26, "Nombre décimal", "=1.5+C4", None),
        (27, "Texte avec ; et ,", '=CONCATENATE("a;b, c","!")', None),
    ]
    for r, libelle, formule, fmt in calculs:
        ws.cell(row=r, column=1, value=libelle).font = Font(bold=(r == 10))
        c = ws.cell(row=r, column=5, value=formule)
        if fmt:
            c.number_format = fmt
    ws["A27"].alignment = Alignment(wrap_text=True)
    for col, largeur in {"A": 28, "B": 16, "C": 12, "D": 14, "E": 14}.items():
        ws.column_dimensions[col].width = largeur
    ws.freeze_panes = "A4"

    graphique = BarChart()
    graphique.title = "Dépenses par poste"
    graphique.add_data(Reference(ws, min_col=5, min_row=3, max_row=8), titles_from_data=True)
    categories_texte(graphique, "Budget", "$A$4:$A$8")
    ws.add_chart(graphique, "G3")

    tarifs = wb.create_sheet("Tarifs")
    tarifs.append(["Paramètre", "Valeur"])
    tarifs.append(["Remise", 0.1])
    tarifs.append(["TVA", 0.2])
    tarifs["B2"].number_format = "0%"
    tarifs["B3"].number_format = "0%"
    return wb


def recu():
    wb = Workbook()
    ws = wb.active
    ws.title = "Suivi"
    ws.append(["Mois", "Recettes", "Dépenses", "Validé"])
    for ligne in [("Janvier", 120, 80, "oui"), ("Février", 95, 130, "non"), ("Mars", 150, 90, "oui"),
                  ("Avril", 80, 70, "oui"), ("Mai", 200, 160, "non")]:
        ws.append(list(ligne))
    ws.add_table(Table(displayName="TableauSuivi", ref="A1:D6",
                       tableStyleInfo=TableStyleInfo(name="TableStyleMedium2", showRowStripes=True)))
    ws.conditional_formatting.add("C2:C6", CellIsRule(operator="greaterThan", formula=["100"],
                                                      fill=PatternFill("solid", bgColor="FFC7CE")))
    liste = DataValidation(type="list", formula1='"oui,non"', allow_blank=True)
    ws.add_data_validation(liste)
    liste.add("D2:D6")
    ws["A1"].comment = Comment("Mois de l'année (commentaire d'essai)", "Collègue fictif")
    ws["A8"] = "Site de l'association"
    ws["A8"].hyperlink = "https://example.org/"
    wb.defined_names["TotalRecettes"] = DefinedName("TotalRecettes", attr_text="Suivi!$B$2:$B$6")
    ws["F1"] = "Total des recettes"
    ws["F2"] = "=SUM(TotalRecettes)"

    courbes = LineChart()
    courbes.title = "Recettes et dépenses"
    courbes.add_data(Reference(ws, min_col=2, max_col=3, min_row=1, max_row=6), titles_from_data=True)
    categories_texte(courbes, "Suivi", "$A$2:$A$6")
    ws.add_chart(courbes, "H2")
    camembert = PieChart()
    camembert.title = "Répartition des recettes"
    camembert.add_data(Reference(ws, min_col=2, min_row=1, max_row=6), titles_from_data=True)
    categories_texte(camembert, "Suivi", "$A$2:$A$6")
    ws.add_chart(camembert, "H20")
    return wb


for nom, fabrique in [("essai-tableur.xlsx", budget), ("essai-recu.xlsx", recu)]:
    premier = SORTIES[0].resolve() / nom
    premier.parent.mkdir(parents=True, exist_ok=True)
    fabrique().save(premier)
    for autre in SORTIES[1:]:
        autre.resolve().mkdir(parents=True, exist_ok=True)
        shutil.copy(premier, autre.resolve() / nom)
    print(f"{nom} : {premier.stat().st_size / 1024:.1f} Ko")
