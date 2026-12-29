#!/usr/bin/env python3
"""Load the UK register of companies (Companies House, free monthly file, Open Government Licence) into SQLite.
Usage: ukregister.py <folder>. The old copy stays in use until the new one is complete."""
import csv, io, os, re, sqlite3, sys, urllib.request, zipfile

SITE = 'https://download.companieshouse.gov.uk/'
NOISE = re.compile(r'\b(?:limited|ltd|plc|public limited company|llp|limited liability partnership|the|and|company|co|uk)\b')


def key(name):
    """The name without its legal ending and punctuation. src/registry.js has the same rule."""
    s = re.sub(r"['’.]", '', name.lower().replace('&', ' and '))
    s = re.sub(r'[^a-z0-9]+', ' ', s)
    return re.sub(r'\s+', ' ', NOISE.sub(' ', s)).strip() or s.strip()


def fetch(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'registry-check/1.0'}), timeout=120)


def main(folder):
    os.makedirs(folder, exist_ok=True)
    page = fetch(SITE + 'en_output.html').read().decode('utf-8', 'replace')
    parts = sorted(set(re.findall(r'BasicCompanyData-(\d{4}-\d\d-\d\d)-part(\d+)_(\d+)\.zip', page)))
    if not parts:
        sys.exit('no file is listed')
    day = max(p[0] for p in parts)
    parts = [p for p in parts if p[0] == day]
    if len(parts) != int(parts[0][2]):
        sys.exit('the list of parts is not complete')
    final, new, tmp = (os.path.join(folder, n) for n in ('uk.sqlite', 'uk.new.sqlite', 'uk.part.zip'))
    if os.path.exists(final):
        try:
            if sqlite3.connect(final).execute("select v from meta where k='day'").fetchone()[0] == day:
                print('already have', day)
                return
        except (sqlite3.Error, TypeError):
            pass
    if os.path.exists(new):
        os.remove(new)
    db = sqlite3.connect(new)
    db.executescript('pragma journal_mode=off; pragma synchronous=off; create table c(no text primary key, name text, key text, status text, type text, address text, born text, ended text, sic text, made_up text, due text, former text) without rowid; create table f(key text, no text); create table meta(k text, v text);')
    total = 0
    iso = lambda d: '-'.join(reversed(d.split('/'))) if d else None
    for d, n, of in parts:
        with fetch(f'{SITE}BasicCompanyData-{d}-part{n}_{of}.zip') as r, open(tmp, 'wb') as o:
            while b := r.read(1 << 20):
                o.write(b)
        with zipfile.ZipFile(tmp) as z, z.open(z.namelist()[0]) as raw:
            rows = csv.reader(io.TextIOWrapper(raw, 'utf-8', 'replace', newline=''))
            at = {h.strip(): i for i, h in enumerate(next(rows))}
            col = lambda r, h: r[at[h]].strip()
            batch, old = [], []
            for r in rows:
                if len(r) < len(at):
                    continue
                no = col(r, 'CompanyNumber')
                adr = ', '.join(x for x in (col(r, f'RegAddress.{h}') for h in ('CareOf', 'POBox', 'AddressLine1', 'AddressLine2', 'PostTown', 'County', 'Country', 'PostCode')) if x)
                was = [col(r, f'PreviousName_{i}.CompanyName') + '|' + (iso(col(r, f'PreviousName_{i}.CONDATE')) or '') for i in range(1, 11) if col(r, f'PreviousName_{i}.CompanyName')]
                batch.append((no, col(r, 'CompanyName'), key(col(r, 'CompanyName')), col(r, 'CompanyStatus'), col(r, 'CompanyCategory'), adr, iso(col(r, 'IncorporationDate')), iso(col(r, 'DissolutionDate')), col(r, 'SICCode.SicText_1'), iso(col(r, 'Accounts.LastMadeUpDate')), iso(col(r, 'Accounts.NextDueDate')), '\n'.join(was)))
                old += [(key(w.split('|')[0]), no) for w in was]
                if len(batch) >= 20000:
                    db.executemany('insert or replace into c values(?,?,?,?,?,?,?,?,?,?,?,?)', batch)
                    db.executemany('insert into f values(?,?)', old)
                    total += len(batch)
                    batch, old = [], []
            db.executemany('insert or replace into c values(?,?,?,?,?,?,?,?,?,?,?,?)', batch)
            db.executemany('insert into f values(?,?)', old)
            total += len(batch)
        os.remove(tmp)
        print(f'part {n} of {of}, {total} companies', flush=True)
    if total < 4_000_000:
        sys.exit(f'only {total} companies, the old copy stays')
    db.executescript(f"create index ck on c(key); create index fk on f(key); insert into meta values('day','{day}'),('count','{total}');")
    db.commit()
    db.close()
    os.replace(new, final)
    print('done', day, total)


main(sys.argv[1])
