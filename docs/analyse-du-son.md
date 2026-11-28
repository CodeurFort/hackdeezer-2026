# Comment Keymotion analyse le son

Mis à jour le samedi 28 novembre 2026 à 16 h. Ce document explique, couche par couche, ce que le moteur écoute dans un morceau, comment il le mesure et avec quel outil. Tout ce qui est décrit ici tourne dans [`engine/`](../engine/README.md). Les mots techniques sont expliqués dans le [lexique](projet.md#lexique).

## Ce qu'on écoute

Pour chaque morceau, le moteur prend **l'extrait de 30 secondes** que Deezer laisse écouter librement. Il le télécharge, le mesure en quelques secondes (3 à 7 selon la charge de l'ordinateur), puis l'efface : seules nos mesures restent, dans [notre jeu de données](projet.md#le-moteur-aujourdhui).

```mermaid
flowchart LR
    E["Extrait de 30 s<br/>(Deezer)"] --> T["Les temps<br/>Beat This!"]
    E --> A["Les accords<br/>lv-chordia"]
    E --> G["Les graves<br/>filtre sous 200 Hz"]
    E --> R["Trois bandes<br/>de fréquences"]
    T --> H["Harmonie"]
    A --> H
    T --> B["Basse"]
    G --> B
    T --> Y["Rythme"]
    R --> Y
    T --> P["Tempo"]
    H --> M["Gamme"]
```

**Les temps passent en premier.** Ce sont les pulsations sur lesquelles on tape du pied. La basse, le rythme et le rythme harmonique se mesurent tous « par temps » : sans les temps, ces trois couches restent non mesurées.

## Les cinq couches, une par une

### 1. Mélodie et gamme

- **Ce qu'on écoute** : la couleur du morceau, plutôt lumineuse (majeur) ou plutôt sombre (mineur).
- **Comment** : la gamme se déduit de la tonalité que l'harmonie a trouvée (couche 2).
- **Outil** : aucun outil de plus ; c'est un calcul sur les accords.
- **Ce qui sort, par exemple** : Stand by Me, « la majeur » ; Fille à Papa, « do mineur ».
- **Fiabilité** : bonne sur les morceaux simples. Un morceau et sa tonalité « cousine » se confondent parfois : Someone Like You, en la majeur, est lu en fa♯ mineur.
- **Pas encore mesuré** : **la mélodie elle-même**, c'est-à-dire l'air chanté, les notes seules et les appoggiatures (ces notes qui frottent avant de se poser, celles qui donnent des frissons chez Adele). Pendant la préparation, l'outil Basic Pitch y arrivait, mais il n'est pas encore dans le moteur.

### 2. Harmonie

- **Ce qu'on écoute** : les accords (plusieurs notes jouées ensemble) et l'ordre dans lequel ils s'enchaînent.
- **Comment** :
  1. **lv-chordia** écoute l'extrait et rend la liste des accords, avec leur début et leur fin : « la mineur de 0,0 s à 1,9 s, puis fa majeur… ». C'est un ensemble de 5 réseaux de neurones, un outil libre.
  2. On jette les accords de moins de 0,3 s, souvent des erreurs, et on fusionne les répétitions.
  3. **La tonalité** : chaque tonalité possible reçoit des points selon les accords présents. L'accord de base (I) rapporte le plus, puis le V, le IV, et ainsi de suite. Celle qui marque le plus gagne. On la dit « ambiguë » si la deuxième est à moins de 10 % derrière.
  4. Chaque accord reçoit son **degré** en chiffres romains (I, IV, V, vi…), pour comparer des morceaux joués dans des tonalités différentes.
  5. On cherche les **suites connues** : la cadence IV–V–I, ii–V–I, la cadence rompue V–vi, bVII–IV–I, la boucle pop I–V–vi–IV, la suite des années 50 I–vi–IV–V et la cadence andalouse. On cherche aussi **les accords qui descendent marche par marche** (do, si, la, sol).
  6. On mesure **le rythme harmonique** (combien de temps dure un accord) et **la part d'accords enrichis** (septièmes, neuvièmes).
- **Outils** : [lv-chordia](https://github.com/openmirlab/lv-chordia) (accords), puis nos propres calculs en Python.
- **Ce qui sort, par exemple** :
  - Get Lucky : « si mineur, ré, fa♯ mineur, mi », un accord tous les 4 temps ;
  - Stand by Me : la suite des années 50 ;
  - Despacito : la boucle pop.
- **Fiabilité** :
  - pendant la préparation, les accords étaient justes 96 % du temps sur les accords simples ;
  - aujourd'hui, Stand by Me, Despacito, Let It Be et Zombie donnent la bonne suite ;
  - Someone Like You rate sa boucle à cause d'un accord mal lu.
- **Limites** : il faut tomber pile sur les 4 accords d'une boucle, et un seul accord mal lu la casse. Les boucles ne sont reconnues que dans 2 % du classement Deezer.

### 3. Basse

- **Ce qu'on écoute** : la ligne la plus grave, et la façon dont elle bouge. Elle peut monter, descendre marche par marche, ou sauter.
- **Comment** :
  1. **Un filtre ne garde que les sons sous 200 Hz**, là où vit la basse. Si les graves ne font pas 10 % du volume du morceau, on considère qu'il n'y a pas de basse audible : la couche est « non mesurée ».
  2. **On cherche quelle note sonne dans les graves**, de mi grave (41 Hz) sur 3 octaves, avec un « chromagramme » : une mesure de la présence des 12 notes au fil du temps.
  3. **On garde une note par temps** (la plus présente pendant ce temps), et on fusionne les répétitions. On obtient une suite de notes, par exemple « ré, fa, mi♭, ré, do ».
  4. On calcule les **intervalles** entre notes voisines. **Une descente**, c'est 4 notes qui descendent chacune d'un demi-ton ou d'un ton. On compte aussi les montées, les pas conjoints, les grands sauts et le chromatisme (les pas d'un demi-ton).
- **Outils** : [SciPy](https://scipy.org) (le filtre), [librosa](https://librosa.org) (le chromagramme), Beat This! (les temps).
- **Ce qui sort, par exemple** : Fille à Papa (Vacra), « ré, fa, mi♭, ré, do… », deux descentes dans l'extrait.
- **Fiabilité** : la descente est validée à l'oreille par Aurian sur 5 titres sur 5. Le moteur la retrouve seul sur ces 5 titres, alors que seulement 17 % des 100 titres du classement Deezer l'ont.
- **Limites** :
  - Le type de basse (une 808 de rap, une basse qui vibre, une guitare basse) n'est pas encore mesuré.
  - Le moteur ne sépare pas les instruments : il écoute tout ce qui est grave, y compris un kick très grave. Pendant la préparation, Demucs séparait les instruments, mais il prend 23 secondes par extrait.

### 4. Rythme

- **Ce qu'on écoute** : la batterie et les percussions. Le « boum » du kick, le « tchak » de la caisse claire, le « tss » du charleston, et les silences entre eux.
- **Comment** :
  1. **Le son est découpé en trois bandes** :
     - les graves, de 30 à 120 Hz, pour le kick ;
     - les médiums, de 150 à 2 500 Hz, pour la caisse claire ;
     - les aigus, de 6 000 à 11 000 Hz, pour le charleston.
  2. **Dans chaque bande, on repère les attaques**, les moments où l'énergie monte d'un coup.
  3. **On pose ces attaques sur une grille de 16 cases par mesure** (4 par temps), avec 60 millisecondes de tolérance.
  4. On mesure :
     - **la densité** de chaque bande, c'est-à-dire la part des cases où ça frappe ;
     - **les contretemps**, la part des coups qui tombent entre les croches : c'est ce qui donne envie de bouger ;
     - **l'air**, la part des cases où rien ne frappe. Une production est aérée quand cette part dépasse 55 %, dense quand elle est sous 25 %.
- **Outils** : [librosa](https://librosa.org) (découpage en fréquences et détection des attaques), Beat This! (la grille).
- **Ce qui sort, par exemple** : Get Lucky est dense (14 % d'air) ; Fille à Papa a 42 % de contretemps.
- **Fiabilité** : bonne pour distinguer les styles. Pendant la préparation, l'afrobeats avait 47 à 49 % de contretemps, le rock 62 % d'air.
- **Limites** : la bande des médiums entend aussi la voix et les instruments, pas seulement la caisse claire.

### 5. Tempo

- **Ce qu'on écoute** : la vitesse, en battements par minute.
- **Comment** :
  1. **Beat This!** trouve chaque temps de l'extrait, et le premier temps de chaque mesure. C'est un réseau de neurones de l'université de Linz.
  2. **Le tempo compté** = 60 divisé par l'écart moyen entre deux temps. On ne garde que les écarts proches de l'écart habituel : un temps manqué ne fausse pas le calcul.
  3. **Deux lectures, sans choisir.** Un même morceau se compte souvent de deux façons : Zombie, c'est 165 ou 83 selon les sites. Pour comparer deux tempos, Keymotion prend la lecture la plus proche (le tempo, sa moitié ou son double), avec une petite pénalité quand il faut changer de lecture.
- **Outil** : [Beat This!](https://github.com/CPJKU/beat_this).
- **Ce qui sort, par exemple** : Let It Be, 73 ; Despacito, 88 ; Get Lucky, 115 ; Stand by Me, 120.
- **Fiabilité** : juste sur 11 morceaux sur 11 pendant la préparation (en acceptant les deux lectures), et sur les 4 références d'aujourd'hui.
- **Limites** :
  - Beat This! compte parfois un morceau à moitié ou au double. La ressemblance n'en souffre pas, puisqu'elle accepte les deux lectures. La commande « plus lent », elle, compare les tempos comptés : un titre compté à moitié peut y passer pour lent.
  - Le tempo ne donne aucun trait, ni « lent » ni « rapide » : avec deux lectures possibles, on ne peut pas l'affirmer.
  - Les titres analysés avant le 28 novembre à 17 h gardent un tempo arrondi, à 2 ou 3 % près.
- **Le tempo divisé par 2, corrigé le 28 novembre.** Le moteur divisait par 2 tout tempo compté au-delà de 130, parce qu'on ressent la moitié dans Someone Like You (136, vécu à 68). C'était une règle tirée d'un seul exemple. Elle touchait 31 titres sur les 100 de la base, et faisait dire « lent » à Beat It (136) et à Timber (130). Un coéquipier l'a repéré, et la règle est retirée.

## Des mesures aux traits, puis à ta veine

1. **Les mesures deviennent des traits**, des phrases simples. Exemples : « la basse descend marche par marche » dès qu'il y a une descente ; « une production dense » quand l'air est sous 25 %. Le tempo ne donne pas de trait : il compte seulement dans la ressemblance.
2. **On compare avec tout le monde.** La base de comparaison, ce sont les 100 premiers titres du classement Deezer : on sait quelle part d'entre eux a chaque trait.
3. **Ta veine, ce sont les traits que tes morceaux ont beaucoup plus souvent que tout le monde.** Il faut le trait dans au moins la moitié de tes titres, et que le hasard ne l'explique qu'au plus une fois sur cinq. Exemple : la basse qui descend dans 5 de tes 5 titres, contre 17 % dans la base. Le hasard ne ferait ça qu'environ une fois sur 7 000.
4. **Un trait jamais mesuré n'est pas compté comme absent.** Si un morceau n'a pas de basse audible, il ne compte ni pour ni contre « la basse descend ».

## Comment on choisit les titres à te proposer

1. **Pour chaque couche, une note de ressemblance de 0 à 1** entre le titre et l'ensemble de tes favoris. Par exemple : sa basse bouge-t-elle comme les tiennes, son tempo est-il le même, dans l'une ou l'autre lecture ?
2. **Toutes les mesures sont mises sur la même échelle.** Chaque écart est comparé à l'écart habituel dans le classement Deezer. Sans ça, une différence de tempo, en battements par minute, écraserait une différence de proportion, entre 0 et 1.
3. **Au départ, chaque couche compte autant.** On ne sait pas encore ce qui touche chaque personne : certains réagissent à la basse, d'autres au rythme ou aux accords. Le score d'un titre est la moyenne de ses cinq notes.
4. **Ensuite, c'est l'auditeur qui choisit.** Dans l'appli, il classe ce qu'il veut retrouver dans les nouveaux titres (la basse, le rythme, les accords…), sans voir le calcul. Plus une couche est placée haut, plus elle compte ; une couche qu'il ne classe pas ne compte pas. S'il ne sait pas ce qu'il aime dans un son, il ne classe rien, et chaque couche compte autant. L'idée et l'écran sont de Vadim.
5. **Ta veine sert à expliquer.** Les traits rares que tes favoris partagent, comme la basse qui descend, sont cités en premier dans les raisons, mais ils ne décident plus seuls du choix.

## Les outils, en un tableau

| Outil | Ce qu'il fait pour nous | Pour quelle couche |
| --- | --- | --- |
| [Beat This!](https://github.com/CPJKU/beat_this) | trouve les temps et les premiers temps de mesure | tempo ; et la grille de la basse, du rythme et du rythme harmonique |
| [lv-chordia](https://github.com/openmirlab/lv-chordia) | reconnaît les accords et leur durée | harmonie, gamme |
| [librosa](https://librosa.org) | découpe le son en fréquences, mesure les notes graves, repère les attaques | basse, rythme |
| [SciPy](https://scipy.org) | le filtre qui ne garde que les graves | basse |
| [PyTorch](https://pytorch.org) | fait tourner les réseaux de neurones de Beat This! et de lv-chordia | tempo, harmonie |
| Nos calculs (Python) | tonalité, degrés, suites, descentes, grille de 16 pas, traits, veine | toutes |

Pas encore dans le moteur, mais essayés pendant la préparation : **Basic Pitch** pour les notes de la mélodie, **Demucs** pour séparer la voix, la batterie, la basse et le reste, et **Essentia** pour la tonalité.
