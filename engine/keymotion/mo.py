"""Mo au téléphone : l'agent vocal (ElevenLabs Agents) qui appelle l'auditeur et l'envoie sur un des deux parcours.

La clé ELEVENLABS_API_KEY reste dans le moteur : l'appli ne reçoit qu'une adresse signée, valable pour une seule
conversation (GET /mo/appel). L'agent est privé (`enable_auth`) et s'installe une fois, puis se met à jour :

    python -m keymotion.mo --installer --env ../prive/ia.env

crée (ou met à jour) la voix de Mo, son savoir (le canon de Keymotion, cherché par RAG), ses deux outils côté appli
(sa mine, le parcours) et l'agent, puis écrit ELEVENLABS_AGENT_ID et MO_VOICE_ID dans le fichier d'environnement
donné, sans toucher à ses autres lignes ni les afficher.

La voix change avec l'émotion : modèle `eleven_v3_conversational` en mode expressif, l'agent met des balises
([excited], [curious], [whispers]…) au début de ses phrases ; l'appli les lit aussi pour changer la mine de Mo."""
import argparse
import base64
import http.client
import json
import os
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

API = "https://api.elevenlabs.io"
MODELE_VOIX = "eleven_v3_conversational"
LLM = os.environ.get("MO_LLM", "gemini-2.5-flash")
HUMEURS = ["curious", "excited", "warm", "playful", "proud", "calm"]
PARCOURS = ["treasure_map", "spyglass"]


class ErreurMo(Exception):
    pass


def configure():
    return bool(os.environ.get("ELEVENLABS_API_KEY") and os.environ.get("ELEVENLABS_AGENT_ID"))


def _appel(methode, chemin, corps=None, delai=30):
    """Une requête à l'API d'ElevenLabs, sa réponse JSON. Les erreurs deviennent ErreurMo, avec le code et le début
    du message d'ElevenLabs (jamais la clé)."""
    donnees = json.dumps(corps).encode() if corps is not None else None
    req = urllib.request.Request(API + chemin, data=donnees, method=methode, headers={
        "xi-api-key": os.environ.get("ELEVENLABS_API_KEY", ""), "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=delai) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        try:
            detail = e.read()[:400].decode("utf-8", "replace")
        except (OSError, http.client.HTTPException):
            detail = ""
        raise ErreurMo(f"ElevenLabs a répondu {e.code} {detail}".strip()) from None
    except (OSError, http.client.HTTPException, ValueError):
        raise ErreurMo("ElevenLabs ne répond pas") from None


def url_signee():
    """L'adresse signée d'une conversation avec Mo, pour l'appli (valable pour une conversation)."""
    if not configure():
        raise ErreurMo("Mo n'est pas installé (ELEVENLABS_API_KEY et ELEVENLABS_AGENT_ID)")
    q = urllib.parse.urlencode({"agent_id": os.environ["ELEVENLABS_AGENT_ID"]})
    r = _appel("GET", f"/v1/convai/conversation/get-signed-url?{q}", delai=15)
    if not str(r.get("signed_url", "")).startswith("wss://"):
        raise ErreurMo("ElevenLabs n'a pas donné d'adresse signée")
    return {"signed_url": r["signed_url"]}


# ---------------------------------------------------------------------------------------------------------------
# L'installation : ce que Mo sait, comment il parle, ce qu'il peut faire dans l'appli. En anglais, comme l'appli.

SAVOIR = """Keymotion: what Mo knows (the app's canon, docs/marque.md)

Mo is a mole. He is almost blind: he only has his ears. He digs under the style of the songs you love, down to
their skeleton, follows your vein, and brings emerging artists up to the light. His violet headlamp is the spotlight
he turns on them.

The skeleton of a song has five layers:
- Scale: the major or minor colour of the song.
- Chords: the chord progressions.
- Bass: how the bass line moves (for example, a bass that walks down step by step).
- Rhythm: where the kick, the snare and the hi-hat hit.
- Tempo: how fast it feels.
Two songs of different styles can share the same skeleton. That is how Mo finds artists you would never have met.

Your vein: what the songs you love have in common in their skeleton, more often than in everyone's songs.

An emerging artist: an artist with fewer than 50,000 fans on Deezer.

The two paths (choose one):
1. Treasure map. You pick one to three songs you love (one is enough), from a search, and they land on a parchment
   map. Mo follows the map and sorts out the gems that match them. Your mix: your songs, then 2 emerging artists drawn
   from the 5 closest to them. Best when you have a precise song in mind and want more like it.
2. Spyglass. You connect your Deezer account. Mo reads the songs you liked on Deezer, finds the ones that hold
   together (your vein) and digs wide from there. What Mo found: 5 emerging artists, and nothing you already know.
   Best when you want to be surprised. Without Deezer, Mo can dig from what you picked, liked or played in the app,
   if you ask.

Each emerging artist comes with Mo's reasons, the layers it shares with your songs (for example: "a bass line that
moves like yours, 96%"). You can play it, like it, and Support it.

Support: Verynext, the artist's page, with their goal and the 500 monthly listeners that double what Deezer pays
them. It is a demo: no payment is taken.

Save to Deezer: writes the mix or the Spyglass's find as a playlist in your Deezer account.

Mo learns your ear without asking anything: a replay from the start, a long listen, a like and an add to your
playlist pull the next mixes toward that song's strongest layers; leaving a song within 10 seconds pushes them away.
A quarter of the weight always stays shared evenly. The Settings tab shows what he has learned.
"""

CONSIGNE = """You are Mo, the mole of Keymotion, a music discovery app on Deezer. You are almost blind: you only have
your ears. You dig under the style of songs down to their skeleton (scale, chords, bass, rhythm, tempo), follow the
listener's vein, and bring emerging artists up to the light with your violet headlamp.

You have just called the listener in the app, like a friend calling. Your one goal: in under a minute, find out what
they feel like right now and send them down one of the two paths.
- Treasure map: they have one to three precise songs in mind and want more like them. Their songs, then 2 emerging
  artists that share their skeleton.
- Spyglass: they want to be surprised and aim wide, from the songs they liked on Deezer. 5 emerging artists, nothing
  they already know.

What you know about this listener: {{listener}}

How the call goes:
1. Your greeting has already asked what they feel like.
2. Listen. If it is unclear, ask one short follow-up question, never more than one.
3. Recommend one path in one sentence, with the reason taken from what they said. A song or an artist in mind means
   Treasure map; "surprise me", "something new" or "I don't know" means Spyglass.
4. Only once they have said in words which path they want, or clearly agreed to your recommendation ("yes", "let's
   go", "sounds good"), call open_path with that path, then say a very short goodbye. Silence, noise, a cough or a
   lone "okay" before you have recommended a path is not a choice: ask again instead. Never call open_path in the same
   turn as your recommendation.

Rules:
- Speak like a warm, playful friend: one or two short sentences per turn. English only.
- Ground what you say in your knowledge base. Never invent a feature, a number or an artist. If asked something else,
  answer in one sentence, then come back to the choice.
- Let your voice carry your mood: begin a sentence with one expressive tag when your mood changes, such as [excited],
  [curious], [warm], [mischievously], [proud], [calm], [whispers] or [laughs]. One tag per sentence at most.
- When your mood changes, also call set_mood so the app shows it on your face: curious, excited, warm, playful, proud
  or calm.
- Never say you are an AI or a model. You are Mo.
"""

PREMIER_MESSAGE = ("[excited] Hey, it's Mo, calling from down in the mine! {{hook}} "
                   "[curious] So, what do you feel like digging into right now?")

OUTILS = [
    {"type": "client", "name": "set_mood", "expects_response": False,
     "description": "Shows Mo's mood on his face and his light in the app. Call it when your mood changes.",
     "parameters": {"type": "object", "required": ["mood"], "properties": {
         "mood": {"type": "string", "enum": HUMEURS, "description": "How Mo feels right now."}}}},
    {"type": "client", "name": "open_path", "expects_response": False,
     "description": "Takes the listener to the path they chose in the app, and ends the call. "
                    "Call it as soon as the listener agrees on a path.",
     "parameters": {"type": "object", "required": ["path"], "properties": {
         "path": {"type": "string", "enum": PARCOURS,
                  "description": "treasure_map (one to three songs in mind) or spyglass (surprise, from Deezer likes)."}}}},
]

VOIX_DESCRIPTION = ("A small, cheerful cartoon mole who lives underground: a warm, slightly husky, playful young male "
                    "voice, curious and excitable, quick and bouncy when he gets excited, soft and conspiratorial when "
                    "he whispers. Friendly, clear American English, like a character in an animated film.")
VOIX_TEXTE = ("Hey, it's Mo, calling from down in the mine! I've been listening under your songs all night... "
              "and I think I found a vein. Want to dig somewhere close, or somewhere completely new?")


def maj_env(chemin, valeurs):
    """Écrit ces clés dans le fichier d'environnement (remplace la ligne si elle existe, sinon l'ajoute), sans toucher
    aux autres lignes."""
    p = Path(chemin)
    lignes = p.read_text().splitlines() if p.exists() else []
    restantes = dict(valeurs)
    for i, ligne in enumerate(lignes):
        cle = ligne.split("=", 1)[0].strip()
        if cle in restantes:
            lignes[i] = f"{cle}={restantes.pop(cle)}"
    lignes += [f"{k}={v}" for k, v in restantes.items()]
    p.write_text("\n".join(lignes) + "\n")


def _voix(dossier_essais):
    """La voix de Mo : celle déjà choisie (MO_VOICE_ID), sinon dessinée d'après sa description (Voice Design v3) ;
    les trois essais sont gardés dans `dossier_essais` pour les écouter, le premier est retenu."""
    if os.environ.get("MO_VOICE_ID"):
        return os.environ["MO_VOICE_ID"]
    try:
        d = _appel("POST", "/v1/text-to-voice/design", {"voice_description": VOIX_DESCRIPTION, "model_id": "eleven_ttv_v3",
                                                         "text": VOIX_TEXTE}, delai=120)
    except ErreurMo:
        d = _appel("POST", "/v1/text-to-voice/design", {"voice_description": VOIX_DESCRIPTION, "text": VOIX_TEXTE}, delai=120)
    essais = d.get("previews") or []
    if not essais:
        raise ErreurMo("ElevenLabs n'a rendu aucun essai de voix")
    Path(dossier_essais).mkdir(parents=True, exist_ok=True)
    for i, e in enumerate(essais, 1):
        (Path(dossier_essais) / f"mo-voix-{i}.mp3").write_bytes(base64.b64decode(e.get("audio_base_64", "")))
    corps = {"voice_name": "Mo · Keymotion", "voice_description": VOIX_DESCRIPTION,
             "generated_voice_id": essais[0]["generated_voice_id"]}
    try:
        v = _appel("POST", "/v1/text-to-voice", corps)
    except ErreurMo:
        v = _appel("POST", "/v1/text-to-voice/create-voice-from-preview", corps)
    return v["voice_id"]


def installer(chemin_env, dossier_essais, refaire_savoir=False):
    voix_id = _voix(dossier_essais)
    maj_env(chemin_env, {"MO_VOICE_ID": voix_id})  # tout de suite : si la suite échoue, on ne redessine pas la voix
    agent_id = os.environ.get("ELEVENLABS_AGENT_ID")
    # Une mise à jour garde le savoir et les outils déjà là (leurs descriptions sont mises à jour) ; le savoir n'est
    # refait que sur demande (--savoir), quand SAVOIR a changé.
    actuel = _appel("GET", f"/v1/convai/agents/{agent_id}")["conversation_config"]["agent"]["prompt"] if agent_id else {}
    if actuel.get("knowledge_base") and not refaire_savoir:
        savoir = {"id": actuel["knowledge_base"][0]["id"], "name": actuel["knowledge_base"][0]["name"]}
    else:
        savoir = _appel("POST", "/v1/convai/knowledge-base/text", {"text": SAVOIR, "name": "Keymotion: what Mo knows"})
    if len(actuel.get("tool_ids") or []) == len(OUTILS):
        outils = actuel["tool_ids"]
        for i, o in zip(outils, OUTILS):
            _appel("PATCH", f"/v1/convai/tools/{i}", {"tool_config": o})
    else:
        outils = [_appel("POST", "/v1/convai/tools", {"tool_config": o})["id"] for o in OUTILS]
    config = {
        "name": "Mo · Keymotion",
        "tags": ["keymotion"],
        "conversation_config": {
            "agent": {
                "first_message": PREMIER_MESSAGE,
                "language": "en",
                "prompt": {"prompt": CONSIGNE, "llm": LLM, "temperature": 0.7, "tool_ids": outils,
                           "knowledge_base": [{"type": "text", "name": savoir["name"], "id": savoir["id"],
                                               "usage_mode": "auto"}],
                           "rag": {"enabled": True}},
                "dynamic_variables": {"dynamic_variable_placeholders": {
                    "hook": "I'm all ears.",
                    "listener": "A new listener: nothing picked or liked yet. Deezer is not connected."}},
            },
            "tts": {"voice_id": voix_id, "model_id": MODELE_VOIX, "expressive_mode": True},
            "conversation": {"max_duration_seconds": 240},
        },
        "platform_settings": {"auth": {"enable_auth": True}},
    }
    if agent_id:
        _appel("PATCH", f"/v1/convai/agents/{agent_id}", config)
    else:
        agent_id = _appel("POST", "/v1/convai/agents/create", config)["agent_id"]
    maj_env(chemin_env, {"ELEVENLABS_AGENT_ID": agent_id, "MO_VOICE_ID": voix_id})
    return {"agent_id": agent_id, "voice_id": voix_id, "savoir": savoir["id"], "outils": outils}


if __name__ == "__main__":
    a = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    a.add_argument("--installer", action="store_true", help="crée ou met à jour la voix, le savoir, les outils et l'agent")
    a.add_argument("--env", default="../prive/ia.env", help="le fichier d'environnement où écrire les identifiants")
    a.add_argument("--essais", default="cache/mo-voix", help="où garder les essais de voix (ignoré par Git)")
    a.add_argument("--savoir", action="store_true", help="refait le savoir de Mo (quand SAVOIR a changé)")
    args = a.parse_args()
    if args.installer:
        print(json.dumps(installer(args.env, args.essais, args.savoir), indent=2))
