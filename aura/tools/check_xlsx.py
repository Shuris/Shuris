"""Recalcula as planilhas no LibreOffice e compara cada fórmula com o valor gravado pelo app.
Uso: AURA_SAMPLES=dir npx vitest run tests/export.test.ts && python3 tools/check_xlsx.py dir"""
import subprocess, sys, glob, os, openpyxl
d = sys.argv[1]; out = os.path.join(d, 'recalc'); os.makedirs(out, exist_ok=True)
files = sorted(glob.glob(d + '/*.xlsx'))
subprocess.run(['soffice', '--headless', '--convert-to', 'xlsx:Calc MS Excel 2007 XML', '--outdir', out, *files], check=True, capture_output=True, timeout=110)
bad = 0
for f in files:
    app, form = openpyxl.load_workbook(f, data_only=True), openpyxl.load_workbook(f)
    calc = openpyxl.load_workbook(os.path.join(out, os.path.basename(f)), data_only=True)
    n = 0
    for ws in form:
        for row in ws.iter_rows():
            for c in row:
                if c.data_type != 'f': continue
                n += 1
                a, b = app[ws.title][c.coordinate].value, calc[ws.title][c.coordinate].value
                a, b = (a or 0), (b or 0)
                if isinstance(a, str) or isinstance(b, str) or abs(a - b) > 1e-6:
                    bad += 1; print('DIFERENÇA', os.path.basename(f), ws.title, c.coordinate, c.value, 'app', a, 'calc', b)
    print(os.path.basename(f), len(form.sheetnames), 'abas', n, 'fórmulas', sum(len(w._charts) for w in form), 'gráficos')
print('OK' if not bad else f'{bad} diferenças'); sys.exit(bool(bad))
