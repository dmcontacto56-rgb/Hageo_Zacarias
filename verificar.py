"""Revisa que content.json sea válido y que existan los archivos que usa la clase:  python verificar.py"""
import json, os, sys
try: sys.stdout.reconfigure(encoding='utf-8')
except Exception: pass
d = os.path.dirname(os.path.abspath(__file__))
try: C = json.load(open(os.path.join(d, 'content.json'), encoding='utf-8'))
except Exception as e: sys.exit(f'✗ content.json inválido: {e}')
falta = [v for v in C['meta'].values() if not os.path.exists(os.path.join(d, v))]
falta += [c['img'] for c in C['cartas'] if not os.path.exists(os.path.join(d, c['img']))]
falta += [f for f in ('index.html','style.css','main.js','audio.js','effects.js','ghostcursor.js','ghostcursor.css','flipcard.js','flipcard.css') if not os.path.exists(os.path.join(d, f))]
print('Alumnos:', len(C['students']), '| Cartas:', len(C['cartas']))
if falta: print('✗ Faltan archivos:'); [print('  -', x) for x in falta]; sys.exit(1)
print('✓ Todo listo para subir a GitHub Pages')
