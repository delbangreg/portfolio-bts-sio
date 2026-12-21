import json
import feedparser

from pathlib import Path
from datetime import datetime, timedelta, timezone
from html.parser import HTMLParser
from html import unescape

# Chemin racine du projet
BASE_DIR = Path(__file__).resolve().parent.parent

# Fichiers de configuration et de données
CONFIG_FILE = BASE_DIR / "config" / "flux_rss.json"
DATA_FILE = BASE_DIR / "data" / "actualites.json"

# Durée de la veille : 7 derniers jours
PERIODE_VEILLE = 7

# Nombre maximum d'articles conservés
MAX_ARTICLES = 50

class NettoyeurHTML(HTMLParser):

    def __init__(self):
        super().__init__()
        self.texte = []

    def handle_data(self, data):
        self.texte.append(data)

    def get_text(self):
        return " ".join(self.texte)


def nettoyer_texte(texte):

    if not texte:
        return ""

    nettoyeur = NettoyeurHTML()

    nettoyeur.feed(texte)

    texte_propre = nettoyeur.get_text()

    texte_propre = unescape(texte_propre)

    return " ".join(texte_propre.split())

def recuperer_date(article):

    date_rss = (
        article.get("published_parsed")
        or article.get("updated_parsed")
    )

    if date_rss is None:
        return None

    date = datetime(
        *date_rss[:6],
        tzinfo=timezone.utc
    )

    return date

def recuperer_articles(source):

    nom_source = source["nom"]
    categorie = source["categorie"]
    url_flux = source["url"]

    print(f"\nLecture de la source : {nom_source}")

    flux = feedparser.parse(url_flux)

    articles = []

    if not flux.entries:
        print("Aucun article trouvé.")
        return articles

    maintenant = datetime.now(timezone.utc)

    date_limite = maintenant - timedelta(
        days=PERIODE_VEILLE
    )

    for article in flux.entries:

        titre = nettoyer_texte(
            article.get("title", "")
        )

        description = nettoyer_texte(
            article.get("summary", "")
            or article.get("description", "")
        )

        lien = article.get("link", "")

        date_publication = recuperer_date(article)

        # Vérifier les informations obligatoires
        if not titre or not lien or not date_publication:
            continue

        # Vérifier que le lien est une adresse web
        if not lien.startswith(("https://", "http://")):
            continue

        # Conserver uniquement les articles récents
        if date_publication < date_limite:
            continue

        # Limiter la longueur du résumé
        if len(description) > 240:
            description = description[:237] + "..."

        nouvel_article = {
            "titre": titre,
            "sous_titre": description,
            "categorie": categorie,
            "source": nom_source,
            "date": date_publication.isoformat(),
            "url": lien
        }

        articles.append(nouvel_article)

    print(f"{len(articles)} article(s) récent(s) récupéré(s).")

    return articles

def supprimer_doublons(articles):

    articles_uniques = {}

    for article in articles:

        identifiant = article["url"].strip()

        if identifiant not in articles_uniques:
            articles_uniques[identifiant] = article

    return list(articles_uniques.values())

def enregistrer_actualites(articles):

    DATA_FILE.parent.mkdir(
        parents=True,
        exist_ok=True
    )

    donnees = {
        "derniere_mise_a_jour": datetime.now(
            timezone.utc
        ).isoformat(),

        "actualites": articles
    }

    with open(DATA_FILE, "w", encoding="utf-8") as fichier:

        json.dump(
            donnees,
            fichier,
            ensure_ascii=False,
            indent=4
        )

    print(f"\nFichier mis à jour : {DATA_FILE}")

def main():

    print("================================")
    print("     VEILLE TECHNOLOGIQUE")
    print("================================")

    # Vérifier la configuration
    if not CONFIG_FILE.exists():
        print("Erreur : fichier de configuration introuvable.")
        return

    with open(CONFIG_FILE, "r", encoding="utf-8") as fichier:
        configuration = json.load(fichier)

    sources = configuration.get("sources", [])

    if not sources:
        print("Erreur : aucune source RSS configurée.")
        return

    tous_les_articles = []

    nombre_sources_reussies = 0

    # Parcourir les sources RSS
    for source in sources:

        try:
            articles = recuperer_articles(source)

            tous_les_articles.extend(articles)

            nombre_sources_reussies += 1

        except Exception as erreur:
            print(f"Erreur sur {source.get('nom', 'source inconnue')} : {erreur}")

    # Ne pas remplacer les anciennes données si toutes les sources échouent
    if nombre_sources_reussies == 0:
        print("\nAucune source n'a pu être traitée.")
        return

    # Nettoyer les doublons
    articles_uniques = supprimer_doublons(
        tous_les_articles
    )

    # Trier du plus récent au plus ancien
    articles_uniques.sort(
        key=lambda article: article["date"],
        reverse=True
    )

    # Limiter le nombre d'articles
    articles_uniques = articles_uniques[:MAX_ARTICLES]

    # Enregistrer les résultats
    enregistrer_actualites(articles_uniques)

    print("\n================================")
    print("RÉCUPÉRATION TERMINÉE")
    print(f"Sources traitées : {nombre_sources_reussies}")
    print(f"Articles conservés : {len(articles_uniques)}")
    print("================================")


if __name__ == "__main__":
    main()

