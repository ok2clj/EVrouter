"""Convert the official public MPO XLSX register to a small, attributed app dataset.
Usage: python3 scripts/import-mpo.py /path/to/Seznam_verDS_2026_10_31_v00.xlsx
Only input values are extracted; the source workbook is never modified.
"""
import json,sys,zipfile,xml.etree.ElementTree as ET,re,hashlib,datetime
from pathlib import Path
SOURCE='https://mpo.gov.cz/cz/energetika/statistika/statistika-a-evidence-cerpacich-a-dobijecich-stanic/seznam-verejne-pristupnych-dobijecich-stanic--280706/'
n={'s':'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
source=Path(sys.argv[1]);z=zipfile.ZipFile(source)
strings=[''.join(t.itertext()) for t in ET.fromstring(z.read('xl/sharedStrings.xml')).findall('s:si',n)]
def number(v):
 try:return float(str(v).replace(',','.').replace(' ',''))
 except (ValueError,TypeError):return None
stations=[];skipped=0
for row in ET.fromstring(z.read('xl/worksheets/sheet1.xml')).findall('s:sheetData/s:row',n):
 if int(row.get('r','0'))<8:continue
 cells={}
 for c in row.findall('s:c',n):
  value=c.findtext('s:v','',n);cells[re.sub(r'\d','',c.get('r'))]=strings[int(value)] if c.get('t')=='s' and value else value
 if any('těžká' in str(value).lower() and ('vozidla' in str(value).lower() or 'automobily' in str(value).lower()) for value in cells.values()):break
 lat,lon=number(cells.get('G')),number(cells.get('H'))
 if lat is None or lon is None or not(48<=lat<=52 and 12<=lon<=19):
  if cells.get('B') or cells.get('J'):skipped+=1
  continue
 connections=[]
 for mode,power,standard in [('M','N','O'),('R','S','T'),('W','X','Y')]:
  connector=cells.get(standard,'').strip().lower();mode=cells.get(mode,'').strip().upper();p=number(cells.get(power));kind='type2' if connector=='typ 2' and mode=='AC' else 'ccs' if connector=='ccs2' and mode in ['DC','UFC'] else None
  if not kind:continue
  known=p is not None and 0<p<=1000
  item={'connector':kind,'power':p if known else (3.7 if kind=='type2' else 50),'powerKnown':known}
  if item not in connections:connections.append(item)
 if not connections:skipped+=1;continue
 address=', '.join(v for v in [cells.get('B','').strip(),cells.get('E','').strip()] if v)
 stations.append({'id':'mpo-'+str(row.get('r')),'name':(cells.get('J') or 'Dobíjecí stanice')+' · '+address,'lat':round(lat,7),'lon':round(lon,7),'connections':connections,'operator':cells.get('J',''),'hours':cells.get('F','').strip(),'url':SOURCE,'source':'MPO','sourceDate':'2026-10-31'})
result={'source':'Ministerstvo průmyslu a obchodu ČR','sourceUrl':SOURCE,'asOf':'2026-10-31','importedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'sha256':hashlib.sha256(source.read_bytes()).hexdigest(),'count':len(stations),'skippedRows':skipped,'stations':stations}
Path('data/mpo-cz.json').write_text(json.dumps(result,ensure_ascii=False,separators=(',',':')))
print(json.dumps({'stations':len(stations),'skippedRows':skipped,'bytes':Path('data/mpo-cz.json').stat().st_size}))
