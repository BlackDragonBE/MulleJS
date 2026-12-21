# Corrections for the Whisper output of tools/transcribe_miel2.py: (regex, replacement), applied to every line.
# The spelling of names follows the Dutch Miel Monteur wiki (mielmonteur.fandom.com/nl, pages of Recht Door Zee!); where the wiki
# has no entry, a second recognizer (Parakeet TDT 0.6B v3) and the other clips decide.
FIXES = [
    (r'\bMilly\b', 'Miel'),
    (r'\bMie\b', 'Miel'),
    (r'\bMielmonteur\b', 'Miel Monteur'),
    (r'\bSven (Schieper|Schipper)\b', 'Sven Skipper'),
    (r'\bSvenskipper\b', 'Sven Skipper'),
    (r'\bScribblen\b', 'Scribbler'),
    (r'\bPeggy Colling\b', 'Peggy PC'),
    (r'\b(Colonia|Colonje)\b', 'Cologne'),
    (r'\b(Wikivitamin|Vicky Vitamine)\b', 'Vicky Vitamien'),
    (r'\bVitamineiland\b', 'Vitamine-eiland'),
    (r'\bRivka\b', 'Rifka'),
    (r'\bVelting', 'Felting'),
    (r'\bChristina Columbus\b', 'Christina Colombus'),
    (r'\bBakkerwilkiet\b', 'Bakker Birgit'),
    (r'\bstootmoedigste\b', 'stoutmoedigste'),
    (r'\bkruinige\b', 'kranige'),
    (r'\bNtuket\b', 'Nantucket'),
    (r'\bde juffrouw Beflink\b', 'juffrouw Flink'),
    (r'\bHorizont\b', 'Horizon'),
    (r'\bVrakbaai\b', 'Wrakbaai'),
    (r'(pekelading|piekenlading|pekelaring)', 'pekelharing'),
    (r'vrachtpekelharing', 'vracht pekelharing'),
    (r'\bbotententonstelling\b', 'botententoonstelling'),
]
