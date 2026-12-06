"""Provinces et territoires : codes GeoNames admin1 → code postal, noms et délais estimés."""

PROVINCES = {
    # admin1: (code, nom FR, nom EN, slug FR, slug EN, délai min, délai max)
    "10": ("QC", "Québec", "Quebec", "quebec", "quebec", 1, 2),
    "08": ("ON", "Ontario", "Ontario", "ontario", "ontario", 1, 3),
    "04": ("NB", "Nouveau-Brunswick", "New Brunswick", "nouveau-brunswick", "new-brunswick", 2, 4),
    "07": ("NS", "Nouvelle-Écosse", "Nova Scotia", "nouvelle-ecosse", "nova-scotia", 2, 4),
    "09": ("PE", "Île-du-Prince-Édouard", "Prince Edward Island", "ile-du-prince-edouard", "prince-edward-island", 2, 4),
    "05": ("NL", "Terre-Neuve-et-Labrador", "Newfoundland and Labrador", "terre-neuve-et-labrador", "newfoundland-and-labrador", 3, 5),
    "03": ("MB", "Manitoba", "Manitoba", "manitoba", "manitoba", 3, 5),
    "11": ("SK", "Saskatchewan", "Saskatchewan", "saskatchewan", "saskatchewan", 4, 6),
    "01": ("AB", "Alberta", "Alberta", "alberta", "alberta", 4, 6),
    "02": ("BC", "Colombie-Britannique", "British Columbia", "colombie-britannique", "british-columbia", 5, 7),
    "12": ("YT", "Yukon", "Yukon", "yukon", "yukon", 7, 12),
    "13": ("NT", "Territoires du Nord-Ouest", "Northwest Territories", "territoires-du-nord-ouest", "northwest-territories", 7, 12),
    "14": ("NU", "Nunavut", "Nunavut", "nunavut", "nunavut", 8, 14),
}
