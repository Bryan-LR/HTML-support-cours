# Atelier de cours

Un support de cours en pages statiques, et un atelier dans le navigateur pour le construire : parties, chapitres, mises en page, blocs, aperçu réel.

## Ouvrir en ligne

- **[Atelier de cours](https://bryan-lr.github.io/HTML-support-cours/atelier.html)** : construire un cours, sans rien installer
- **[Cours d'exemple](https://bryan-lr.github.io/HTML-support-cours/)** : voir le résultat

Les modifications faites dans l'atelier en ligne restent dans votre navigateur. Pour les publier : **Télécharger (ZIP)** ou **Enregistrer dans le dossier**, puis pousser le dossier `cours` sur `main`.

## Travailler en local

Depuis la racine du dépôt :

```bash
python3 -m http.server 8000 --directory cours
```

Puis ouvrir <http://localhost:8000/atelier.html>. Le cours d'exemple est à <http://localhost:8000/>.

1. Modifier la structure à gauche (**+** sur une section en insère une juste après, **↑ ↓** la déplacent), le texte au centre ; l'aperçu à droite suit.
2. **Enregistrer dans le dossier** (Edge, Chrome) : choisir le dossier `cours`. Ailleurs : **Télécharger (ZIP)**.
3. Publier le dossier `cours` sur n'importe quel hébergement de fichiers statiques.

Pour reprendre un cours, en particulier après des corrections faites sur le site : **Ouvrir un dossier**. Le texte des pages l'emporte alors sur `projet.json`.

## Images et animations

- **Images** : bouton « + Image », glisser-déposer ou coller dans le texte.
- **Étapes** : bloc `:::etapes`, étapes séparées par `===`.
- **Animations** : bouton « + Animation » (formes, flèches, textes, images ; position, couleur et visibilité par étape ; effets en continu et défilement en boucle).

## Le cours produit

Menu, numérotation, diaporama, impression en PDF, annotations personnelles, commandes de classe (touche `C`), usage hors ligne. Syntaxe : `cours/guide.html`.

Mot de passe du mode édition du cours d'exemple : `atelier`. **À changer** dans les réglages de l'atelier. Ce n'est pas une protection : le site est public.

## Développement

```bash
node tests/generer.mjs
node tests/check.mjs
```

`generer.mjs` réécrit les pages d'exemple à partir de `cours/projet.json`.

## Limites de cette première version

- Les annotations sont rattachées au contenu des blocs, pas encore à un identifiant fixe.
- Les images ajoutées restent dans le navigateur jusqu'à l'enregistrement ou au ZIP ; « Importer projet.json » ne les apporte pas.
- Une page retouchée à la main avec du HTML hors du texte n'est plus modifiable dans l'atelier (elle est laissée telle quelle).
- Supprimer un chapitre ne supprime pas son fichier dans le dossier.
