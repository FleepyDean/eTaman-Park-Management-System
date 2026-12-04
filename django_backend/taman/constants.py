"""Reference values shared by the Park Profile and Mapping Subsystem."""

SQM_PER_ACRE = 4046.8564224  # "Keluasan (Ekar)" is recorded in acres

# Mirrors SENARAI_PBT in the frontend. Source: https://jkt.kpkt.gov.my/data-pbt-senarai_pbt/
PBT_NAMES = {
    'MBJB': 'Majlis Bandaraya Johor Bahru',
    'MBIP': 'Majlis Bandaraya Iskandar Puteri',
    'MBPG': 'Majlis Bandaraya Pasir Gudang',
    'MPBP': 'Majlis Perbandaran Batu Pahat',
    'MPKluang': 'Majlis Perbandaran Kluang',
    'MPMuar': 'Majlis Perbandaran Muar',
    'MPKulai': 'Majlis Perbandaran Kulai',
    'MPSegamat': 'Majlis Perbandaran Segamat',
    'MPPengerang': 'Majlis Perbandaran Pengerang',
    'MPPn': 'Majlis Perbandaran Pontian',
    'MDKT': 'Majlis Daerah Kota Tinggi',
    'MDLabis': 'Majlis Daerah Labis',
    'MDMersing': 'Majlis Daerah Mersing',
    'MDSR': 'Majlis Daerah Simpang Renggam',
    'MDTangkak': 'Majlis Daerah Tangkak',
    'MDYP': 'Majlis Daerah Yong Peng',
}

# ADP1 availability boolean on Taman -> (master facility name, category, other accepted names)
LEGACY_FACILITIES = {
    'tandas': ('Tandas', 'Infrastruktur', ['Tandas Awam']),
    'playground': ('Taman Permainan', 'Kemudahan', ['Playground']),
    'parking': ('Tempat Letak Kereta', 'Infrastruktur', ['Parking']),
    'surau': ('Surau / Tempat Ibadat', 'Infrastruktur', ['Surau']),
}


def pbt_full_name(code):
    return f'{PBT_NAMES[code]} ({code})' if code in PBT_NAMES else code


def normalize_pbt(value):
    """Return the PBT code for a stored value.

    Records hold either the code ("MBJB", from imports and seed data) or the full
    name ("Majlis Bandaraya Johor Bahru (MBJB)", from the park form).
    Unknown values (e.g. "Rizab Hutan") are returned lower-cased.
    """
    text = (value or '').strip()
    lowered = text.lower()
    for code, name in PBT_NAMES.items():
        if lowered in (code.lower(), name.lower(), pbt_full_name(code).lower()):
            return code
    return lowered
