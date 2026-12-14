"""Deuxième avis indépendant : décrit un .xlsx en JSON avec openpyxl (formules, valeurs, formats, styles,
fusions, largeurs, volet figé, graphiques, éléments avancés). Utilisé par les tests."""
import json
import sys
import zipfile

from openpyxl import load_workbook
from openpyxl.utils import get_column_letter


def couleur(c):
    return c.rgb if c is not None and c.type == "rgb" else None


def decrire(chemin):
    wb = load_workbook(chemin)  # formules
    wb_valeurs = load_workbook(chemin, data_only=True)  # valeurs enregistrées (résultats en cache)
    sortie = {"feuilles": {}, "noms": sorted(wb.defined_names.keys())}
    for ws in wb.worksheets:
        wv = wb_valeurs[ws.title]
        cellules = {}
        for ligne in ws.iter_rows():
            for c in ligne:
                if c.value is None:
                    continue
                cellules[c.coordinate] = {
                    "valeur": str(c.value),
                    "cache": None if wv[c.coordinate].value is None else str(wv[c.coordinate].value),
                    "format": c.number_format,
                    "gras": bool(c.font and c.font.b),
                    "couleur": couleur(c.font.color) if c.font else None,
                    "fond": couleur(c.fill.fgColor) if c.fill and c.fill.fill_type == "solid" else None,
                    "retour": bool(c.alignment and c.alignment.wrap_text),
                    "horizontal": c.alignment.horizontal if c.alignment else None,
                    "bordure": bool(c.border and c.border.left and c.border.left.style),
                }
        sortie["feuilles"][ws.title] = {
            "cellules": cellules,
            "fusions": sorted(str(r) for r in ws.merged_cells.ranges),
            "largeurs": {get_column_letter(i): round(v.width, 2) for v in ws.column_dimensions.values() if v.width
                         for i in range(v.min or 1, (v.max or v.min or 1) + 1)},
            "fige": ws.freeze_panes,
            "graphiques": [type(g).__name__ for g in ws._charts],
            "mise_en_forme_conditionnelle": len(ws.conditional_formatting),
            "validations": len(ws.data_validations.dataValidation),
            "commentaires": sum(1 for l in ws.iter_rows() for c in l if c.comment),
            "tableaux": sorted(ws.tables.keys()),
            "liens": sum(1 for l in ws.iter_rows() for c in l if c.hyperlink),
        }
    with zipfile.ZipFile(chemin) as z:
        sortie["parties"] = sorted(z.namelist())
    return sortie


print(json.dumps(decrire(sys.argv[1]), ensure_ascii=False, indent=1))
