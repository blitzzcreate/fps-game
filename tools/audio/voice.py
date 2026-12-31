"""Radio dialogue. Speaks every line of src/mission/script.json with Kokoro (Apache-2.0), then builds the characters:
  LARK     dry and quick, over a hand-held radio: band limit, clipping, squelch, cockpit noise, small dropouts
  FOREMAN  calm and corporate over the train's speakers; from foreman_boss_1 on it is the excavator talking
  AUDITOR  a cool, exact woman whose pitch hardly moves, over the Vesper's speakers between two clicks of a counter; from auditor_boss_1 on
           she is the crane: struck rails ring with her and the bridge answers on the beat. No growl and no octave-down, that is Foreman
  DISPATCH an old-fashioned station announcer, light, courteous, clipped, over a yard full of horn speakers that do not quite agree on the time; never
           raised. From dispatch_boss_1 on it is the tower itself: closer, relays clacking in its pauses, its two-tone gong (B, G) under the words.
           High where Foreman is low, a man where the Auditor is a woman, no chime in front where the PA has one
  PA       recorded announcement through a horn speaker, after a chime
  OFFICE   Head Office. The same woman as the PA, because the PA was never a recording: no chime in front, nearer, the wide middle of the horn instead of
           its nose, and the other poles of the town a street behind her. From office_boss_1 on she sits in the Paymaster's vault: a steel room round the
           words and coin running through a counter under them, which steps back while she speaks and hurries when she pauses.
           Part five: `office_meeting` is the town's horns once more; in the tower she is on the hall's own speakers, near and clear; from office_hq_board on
           she is a woman sitting in a carpeted room with a typewriter in front of her, and nothing at all between her and you
  CHAIR    THE CHAIRMAN. An old man, slow and courteous, dictating to a machine that is long since talking to itself: a wax cylinder with its hiss, its wow and
           a tick once a turn. He is made sentence by sentence, each with its own seed, so a sentence he says twice is the same groove twice
  PIT      Number One. No voice at all: strokes on the shaft bell, counted out from the line's `bells` (see `signals`). OFFICE below ground (`office_pit_*`) is
           on a loudspeaker over the lamp-room door that nobody has serviced since it was hung; in the boardroom before and after it she is in the room
  WRITER   THE UNDERWRITER. A soft, warm, well-fed man who is sorry, usually in advance: no hurry, no edge, very near the microphone. Over the town and in the ship he is on a loudhailer that has
           been well looked after; from writer_boss_1 on he is in the lantern, a small room of ground glass, with the knife edge he hangs from creaking under him, and it steps back while he speaks
  Part seven otherwise: OFFICE is on the skiff's set by a trunk line from the tower (`trunk`), with the policy in front of her; `office_sign` and `office_settled` are in the room. LARK has two takes of the lines that can fall while
           one stands on her deck (DECK): the radio, and `<id>_deck`, the same words with nothing but three metres of wind in between. The runtime picks (src/audio/dialogue.js); both are the same length
  RECEIVER THE RECEIVER. A clerk who is also an auctioneer: dry, quick, level, no doubt anywhere, and the pauses are as long as it takes to write a number down. From the bottom of the Cut he is on a harbour tannoy, with the
           basin under it, which gives every word back once from the water and once from the far quay (`harbour`); from receiver_boss_1 on he is in the wheelhouse, close by, and the ticket printer runs whenever he does not (`wheelhouse`)
  Part eight otherwise: OFFICE is on the trunk line again until the sale is off; `office_lot` and `office_last` are in the room, and in the last one she shuts the book
  TRUSTEE  THE TRUSTEE. An old family solicitor: slow, kindly, warm, and not to be moved. Every sentence comes to rest before the next one is begun. On the mole he is on the works tannoy, a horn with ice in its throat, so what is
           warm in him does not get through and what is left rings a little; the frozen sea sends it back later, the treble first, the way ice does (`works_horn`). From trustee_boss_1 on he is close by, with the screw of the
           seal press turning over his head (`presshead`), and it holds still while he speaks
  Part nine otherwise: OFFICE is on the trunk line until the order is discharged; `office_thaw` is in the room, and one hears the chair
  CHARGE   THE CHARGE. The voice every bank has on the telephone, and nobody has ever met: warm, smooth, in no hurry, neither quite a man nor quite a woman, and pleased with everything you do. It comes out of the works telephone
           bells, so there is a gong in it and nothing under 300; the line hums, and spits a little on every s (`switchboard`). From charge_boss_1 on it is close by, between two hundred glass jars, with the needle of a meter ticking
           whenever it is not speaking (`jars`). In charge_die the hum stops behind it, and it is a small voice in an open place
  CROWN    THE CROWN. An old lady who has never been interrupted: high, exact, tired of it all and far too well brought up to say so. She says "we", and it is so: an octave under her somebody else says the same words at the same
           moment, very quietly. From the letter on it is a proclamation, read out from the tower to a whole town in the open air after two trumpets where there should be three (`proclaimed`). From crown_nave on it is in the big wet
           room (`enthroned`), and from crown_boss_1 on close by, with an iron cage round it and chains that take the weight when it stops. In crown_die the other one is gone, the room goes too, and there is one drop
  Part eleven otherwise: OFFICE opens the letter at the table under the awning, is on the trunk line while the player is up the hill, and taps an egg at the end
  LIFT     THE LIFT. A salvage master of the hearty kind, delighted to see you, and with a tune in him: everybody else in this cast has had melody taken away, he has been given more. He has no mouth, he has a pole face five metres across,
           so his voice is something that the magnet does to the hum: every syllable is pulled on to the nearest note of it and stays there (`hearty`), the pot rings with the vowels, a contactor closes before he speaks and opens after. Over
           the water he is on the ship's hailer (`hailed`), in the hold and the tank he is in the plates (`plated`), from lift_boss_1 on he hangs overhead with a yard of loose steel buzzing on his face (`overhead`). In lift_die he lets go:
           the hum goes down while he speaks, nothing pulls the words straight any more, and the last few are only a kind man's
  Part twelve otherwise: OFFICE is on the trunk line, with the charter in front of her; in office_letgo she is in the room, and a penny goes into an envelope
  Part ten otherwise: OFFICE is in the room for the telephone (`office_demand`: it rings behind her) and again at the end, out in the rain; in between she is on the trunk line
Usage: python voice.py <id> ...   (no ids: everything, and the older lines come out as other takes. Do not.)   Raw takes are cached in $HP_AUDIO_TMP/raw. Writes public/assets/audio/voice/*.mp3 and durations.json."""
import hashlib, json, sys
import numpy as np
from dsp import *
from parts import clack, scrape, thump

MODELS = Path(os.environ.get('HP_VOICE_MODELS', '/home/user/.toolchain/voice-models')); RAW = TMP / 'raw'; RAW.mkdir(exist_ok=True)
SCRIPT = json.loads((ROOT / 'src/mission/script.json').read_text())['lines']
# Direction per line: speed, urgency 0..1 (level, pitch, radio overload), pause range in seconds, optional respelling for the voice model.
D = lambda speed=1.1, u=0.0, gap=(0.16, 0.34), say=None: dict(speed=speed, u=u, gap=gap, say=say)
LARK = dict(
    lark_intro_1=D(1.02, 0, (0.24, 0.5)), lark_intro_2=D(1.06, 0.05, (0.2, 0.36)), lark_intro_3=D(1.02, 0, (0.2, 0.55)), lark_drop=D(1.1, 0.1, (0.2, 0.36)), lark_move=D(1.1, 0, (0.22, 0.4)),
    lark_slide=D(1.1, 0.25), lark_contact=D(1.12, 0.15, (0.18, 0.36)), lark_gap=D(1.11, 0.45), lark_wasps=D(1.18, 0.4), lark_tail_clear=D(1.1, 0), lark_shutter=D(1.22, 0.95, (0.1, 0.18)), lark_steam=D(1.12, 0.1), lark_skitters=D(1.08, 0.25, (0.2, 0.36)),
    lark_bulwark=D(1.08, 0.3), lark_sever=D(1.12, 1.0, (0.1, 0.18)), lark_sever_hurry=D(1.18, 1.0, (0.1, 0.18)), lark_onboard=D(1.07, 0.35), lark_second=D(1.12, 0.1), lark_crane_ahead=D(1.12, 0.25), lark_crane=D(1.12, 0.1), lark_lancers=D(1.1, 0.3), lark_door=D(1.06, 0, (0.2, 0.4)),
    lark_battery=D(1.08, 0.7, (0.12, 0.22)), lark_battery_move=D(1.2, 0.6, (0.12, 0.22)), lark_raiders_done=D(1.04, 0.05, (0.26, 0.55)), lark_storm=D(1.1, 0.45, (0.16, 0.42)), lark_boss=D(1.02, 0.5, (0.18, 0.4)), lark_boss_battery=D(1.18, 0.55, (0.12, 0.24)),
    lark_phase2=D(1.13, 0.9, (0.1, 0.2)), lark_harpoon=D(1.13, 0.55, (0.12, 0.22)), lark_tender_go=D(1.16, 1.0, (0.09, 0.17)), lark_phase3=D(1.13, 0.85, (0.1, 0.2)), lark_lance=D(1.14, 0.6, (0.14, 0.26)), lark_win_1=D(1.12, 0.8, (0.14, 0.3)), lark_win_2=D(0.98, 0, (0.24, 0.4)),
    lark_end=D(1.03, 0, (0.24, 0.46)), lark_hurt=D(1.12, 0.5), lark_fall=D(1.11, 0.55, (0.12, 0.24)), lark_death_1=D(1.05, 0.9, (0.3, 0.5)), lark_respawn_1=D(1.08, 0, (0.24, 0.4)), lark_respawn_2=D(1.08, 0, (0.2, 0.36)),
    # Part two: the brakes, the crossing, the Vesper, the Auditor
    lark_brakes_dead=D(1.1, 0.35, (0.2, 0.42)), lark_vesper_1=D(1.12, 0.3, (0.18, 0.36)), lark_vesper_2=D(1.1, 0.15, (0.2, 0.4)), lark_crossing=D(1.04, 0, (0.26, 0.5)), lark_menders=D(1.13, 0.4, (0.14, 0.28)), lark_board2=D(1.12, 0.45, (0.16, 0.4)),
    lark_slag=D(1.1, 0.25, (0.18, 0.34)), lark_stokers=D(1.1, 0.35, (0.2, 0.36)), lark_thumpers=D(1.17, 0.75, (0.12, 0.26)), lark_door2=D(1.1, 0, (0.2, 0.4)), lark_press=D(1.06, 0.1, (0.24, 0.42)), lark_press_2=D(1.08, 0, (0.24, 0.46)),
    lark_foundry_clear=D(1.05, 0, (0.24, 0.44)), lark_casthouse=D(1.03, 0.1, (0.26, 0.55)), lark_auditor=D(1.13, 0.6, (0.14, 0.28)), lark_auditor_2=D(1.16, 0.75, (0.12, 0.24)), lark_auditor_menders=D(1.19, 0.95, (0.1, 0.2)), lark_auditor_3=D(1.12, 0.7, (0.13, 0.28)),
    lark_win2_1=D(1.13, 0.7, (0.14, 0.32)), lark_brake=D(1.0, 0, (0.4, 0.7)), lark_win2_2=D(0.97, 0, (0.34, 0.6)), lark_hurt_fire=D(1.08, 0.35, (0.22, 0.38)), lark_respawn_3=D(1.05, 0, (0.24, 0.42)),
    # Night Shift. She has done this before: dry and unhurried between cars, quicker only when it matters
    lark_shift_intro=D(1.06, 0, (0.24, 0.44)), lark_shift_clear_1=D(1.09, 0, (0.2, 0.34)), lark_shift_clear_2=D(1.05, 0, (0.26, 0.42)), lark_shift_clear_3=D(1.07, 0, (0.24, 0.42)), lark_shift_next_1=D(1.12, 0.2, (0.18, 0.32)), lark_shift_next_2=D(1.12, 0.1, (0.18, 0.32)),
    lark_shift_inspection=D(1.06, 0.25, (0.2, 0.38)), lark_shift_low=D(1.16, 0.6, (0.12, 0.24)), lark_shift_record=D(1.04, 0.05, (0.26, 0.5)), lark_shift_over=D(1.0, 0, (0.3, 0.5)), lark_shift_over_2=D(0.98, 0, (0.4, 0.7)),
    # The armoury. Shop talk: the company is the joke, she only reads it out. The pause before the point does the work
    lark_store_1=D(1.05, 0, (0.26, 0.46)), lark_store_buy_1=D(1.06, 0, (0.26, 0.42)), lark_store_buy_2=D(1.05, 0, (0.3, 0.5)), lark_store_poor=D(1.07, 0, (0.24, 0.42)), lark_loadout=D(1.06, 0, (0.22, 0.4)), lark_requisition=D(1.08, 0.1, (0.22, 0.4)),
    lark_mastery_1=D(1.1, 0.1, (0.2, 0.34)), lark_mastery_2=D(1.05, 0, (0.26, 0.44)),
    # Part three. Morning, on foot: she is tired and a little giddy. Teaching lines are slow and exact, the jokes come after a breath
    lark_matins_1=D(1.1, 0.2, (0.2, 0.42)), lark_matins_2=D(1.05, 0.05, (0.24, 0.46)), lark_yard=D(1.04, 0, (0.26, 0.5)), lark_wagons=D(1.14, 0.7, (0.14, 0.28)), lark_points=D(1.07, 0.15, (0.2, 0.4)), lark_points_hit=D(1.06, 0.45, (0.2, 0.34)),
    lark_pointsmen=D(1.13, 0.5, (0.14, 0.3)), lark_couplers=D(1.1, 0.4, (0.16, 0.32)), lark_sorting_clear=D(1.07, 0, (0.22, 0.4)), lark_live=D(1.09, 0.2, (0.2, 0.38)), lark_depot_clear=D(1.03, 0.05, (0.26, 0.5)), lark_tower=D(1.0, 0, (0.3, 0.56)),
    lark_dispatch=D(1.12, 0.5, (0.14, 0.3)), lark_dispatch_2=D(1.13, 0.7, (0.12, 0.26)), lark_dispatch_3=D(1.12, 0.65, (0.13, 0.28)), lark_matins_go=D(1.14, 0.85, (0.11, 0.24)), lark_win3_1=D(1.12, 0.65, (0.14, 0.34)), lark_master=D(1.04, 0.25, (0.26, 0.44)),
    lark_win3_2=D(1.0, 0, (0.32, 0.6)), lark_hurt_wagon=D(1.06, 0.1, (0.24, 0.42)), lark_hurt_live=D(1.15, 0.7, (0.14, 0.24)), lark_hooked=D(1.18, 1.0, (0.09, 0.16)), lark_respawn_4=D(1.05, 0, (0.26, 0.44)),
    # Part four. Late morning and no breakfast. Cheerful for one line, then quieter than she has ever been; the boss lines are quick because they have to be
    lark_breakfast=D(1.02, 0, (0.28, 0.54)), lark_office_1=D(1.04, 0.1, (0.28, 0.5)), lark_office_2=D(1.07, 0.3, (0.2, 0.38)), lark_buckets=D(1.05, 0.05, (0.24, 0.42)), lark_drop_hit=D(1.05, 0.3, (0.3, 0.42)), lark_ropeway=D(1.06, 0.1, (0.22, 0.42)),
    lark_drop_self=D(1.02, 0, (0.24, 0.4)), lark_linemen=D(1.13, 0.55, (0.14, 0.28)), lark_bailiffs=D(1.1, 0.45, (0.16, 0.32)), lark_rows_clear=D(1.06, 0, (0.24, 0.42)), lark_works=D(1.11, 0.3, (0.18, 0.34)), lark_works_clear=D(1.1, 0.2, (0.2, 0.36)),
    lark_square=D(1.04, 0.3, (0.28, 0.56)), lark_paymaster=D(1.13, 0.6, (0.14, 0.28)), lark_paymaster_2=D(1.14, 0.75, (0.12, 0.26)), lark_paymaster_3=D(1.13, 0.7, (0.12, 0.28)), lark_boilers=D(1.17, 0.95, (0.1, 0.2)),
    lark_win4_1=D(1.1, 0.6, (0.16, 0.36)), lark_whistle=D(1.0, 0.1, (0.36, 0.6)), lark_win4_2=D(0.98, 0, (0.34, 0.62)), lark_hurt_brine=D(1.15, 0.65, (0.14, 0.24)), lark_hurt_steam=D(1.18, 0.9, (0.1, 0.18)), lark_hurt_salt=D(1.05, 0, (0.26, 0.44)),
    lark_respawn_5=D(1.05, 0, (0.26, 0.46)),
    # Part five. After lunch, from outside, looking up. She counts floors; the teaching lines are the slowest she has, the Chairman's are the fastest; the last line is nobody's business
    lark_hq_1=D(1.05, 0.15, (0.24, 0.46)), lark_hq_2=D(1.05, 0.05, (0.24, 0.42)), lark_hq_ride=D(1.05, 0, (0.24, 0.42)), lark_hq_drop=D(1.06, 0.15, (0.22, 0.4)), lark_hq_ushers=D(1.11, 0.45, (0.16, 0.32)), lark_hq_lobby_clear=D(1.07, 0, (0.22, 0.4)),
    lark_hq_stacks=D(1.08, 0.25, (0.2, 0.4)), lark_hq_weight=D(1.05, 0.1, (0.26, 0.44)), lark_hq_records_clear=D(1.05, 0, (0.28, 0.48)), lark_hq_paternoster=D(1.06, 0.1, (0.22, 0.42)), lark_hq_registrars=D(1.12, 0.6, (0.14, 0.3)), lark_hq_counting_clear=D(1.04, 0.05, (0.28, 0.5)),
    lark_chairman=D(1.12, 0.6, (0.14, 0.3)), lark_chairman_hit=D(1.06, 0.4, (0.24, 0.34)), lark_chairman_again=D(1.03, 0.1, (0.3, 0.46)), lark_chairman_2=D(1.13, 0.75, (0.12, 0.26)), lark_chairman_3=D(1.13, 0.7, (0.12, 0.28)),
    lark_win5_1=D(1.0, 0.05, (0.34, 0.6)), lark_gavel=D(1.0, 0, (0.34, 0.56)), lark_win5_2=D(0.98, 0, (0.34, 0.62)),
    # Part six. Late afternoon, and she is at the top of a hole with a card in her hand. Quieter than the tower: there is nobody else on the line. The card is read out slowly; robots and the roof are quick; the end is the slowest she has ever been
    lark_pit_1=D(1.05, 0.1, (0.26, 0.46)), lark_pit_2=D(1.05, 0.1, (0.24, 0.44)), lark_pit_cage=D(1.02, 0, (0.30, 0.5)), lark_pit_lamp=D(1.04, 0, (0.26, 0.46)), lark_pit_roof=D(1.07, 0.15, (0.22, 0.42)), lark_pit_roof_hit=D(1.05, 0.3, (0.3, 0.42)),
    lark_pit_road=D(1.13, 0.55, (0.14, 0.3)), lark_pit_fall=D(1.05, 0.05, (0.24, 0.42)), lark_pit_landing_clear=D(1.06, 0, (0.24, 0.42)), lark_pit_belt=D(1.07, 0.1, (0.22, 0.44)), lark_pit_reverse=D(1.15, 0.8, (0.11, 0.24)),
    lark_pit_shotfirers=D(1.14, 0.7, (0.12, 0.28), 'Shot-firer! The small one with the satchel. It wants a prop, and it wants you standing under it. Shoot that one first.'), lark_pit_beltroad_clear=D(1.05, 0, (0.28, 0.5)), lark_pit_dark=D(1.03, 0, (0.26, 0.46)),
    lark_pit_hewers=D(1.13, 0.65, (0.13, 0.28)), lark_pit_rooms_clear=D(1.03, 0.1, (0.28, 0.52)), lark_pit_face=D(1.02, 0.15, (0.30, 0.54)), lark_numberone=D(1.11, 0.5, (0.16, 0.32)), lark_numberone_hit=D(1.07, 0.4, (0.22, 0.36)), lark_numberone_2=D(1.13, 0.75, (0.12, 0.27)),
    lark_numberone_lamp=D(1.09, 0.4, (0.18, 0.34)), lark_numberone_3=D(1.13, 0.7, (0.12, 0.28)), lark_numberone_king=D(1.05, 0.3, (0.26, 0.42)), lark_win6_1=D(1.0, 0.05, (0.34, 0.6)), lark_bell=D(0.98, 0, (0.36, 0.6)), lark_win6_2=D(0.98, 0, (0.34, 0.62)),
    lark_hurt_roof=D(1.05, 0.05, (0.26, 0.42)), lark_hurt_breaker=D(1.13, 0.7, (0.14, 0.26)), lark_respawn_6=D(1.05, 0, (0.26, 0.46)),
    # Part seven. Evening, and for once she is there herself: louder than on the set, because of the wind, and enjoying it more than she lets on. Teaching lines are slow and exact; the gags come after a breath; the last two are the quietest
    lark_ship_1=D(1.0, 0, (0.30, 0.56)), lark_ship_2=D(1.08, 0.4, (0.22, 0.40)), lark_skiff_1=D(1.05, 0.25, (0.24, 0.44)), lark_skiff_blister=D(1.07, 0.3, (0.20, 0.38)), lark_skiff_blister_hit=D(1.06, 0.35, (0.24, 0.44)),
    lark_skiff_belly=D(1.09, 0.45, (0.18, 0.34)), lark_skiff_stern=D(1.05, 0.2, (0.24, 0.42)), lark_stern_cell=D(1.05, 0.1, (0.24, 0.42)), lark_stern_hit=D(1.06, 0.15, (0.26, 0.40)), lark_stern_slack=D(1.06, 0.1, (0.22, 0.42)),
    lark_keel=D(1.03, 0.1, (0.28, 0.50)), lark_keel_riggers=D(1.13, 0.6, (0.14, 0.30)), lark_keel_net=D(1.06, 0.1, (0.22, 0.38)), lark_keel_riser=D(1.04, 0.05, (0.28, 0.46)), lark_keel_clear=D(1.04, 0, (0.28, 0.48)),
    lark_back=D(1.07, 0.25, (0.22, 0.40)), lark_back_adjusters=D(1.12, 0.6, (0.14, 0.30)), lark_back_gap=D(1.06, 0.15, (0.24, 0.42)), lark_back_clear=D(1.02, 0.1, (0.30, 0.52)),
    lark_writer_1=D(1.08, 0.35, (0.20, 0.38)), lark_writer_hit=D(1.16, 0.9, (0.10, 0.22)), lark_writer_2=D(1.14, 0.8, (0.12, 0.26)), lark_writer_doors=D(1.10, 0.5, (0.18, 0.32)), lark_writer_3=D(1.10, 0.55, (0.16, 0.32)),
    lark_win7_1=D(1.0, 0.05, (0.34, 0.58)), lark_settle=D(0.98, 0, (0.40, 0.62)), lark_win7_2=D(0.97, 0, (0.36, 0.66)),
    lark_over_1=D(1.12, 0.8, (0.16, 0.26)), lark_over_2=D(1.06, 0.4, (0.24, 0.38)), lark_over_3=D(1.05, 0.3, (0.28, 0.42)), lark_hurt_ballast=D(1.13, 0.75, (0.14, 0.26)), lark_hurt_wind=D(1.06, 0.2, (0.24, 0.38)), lark_respawn_7=D(1.04, 0, (0.28, 0.46)),
    # Part eight. Midnight, and then the small hours: she is at a table with other people asleep round it, so low and near, and drier the later it gets. Teaching lines are exact (which way the water goes is the whole lesson); robots are quick; the last two are breakfast
    lark_cut_1=D(1.02, 0, (0.30, 0.52)), lark_cut_2=D(1.06, 0.2, (0.24, 0.42)), lark_cut_3=D(1.02, 0.05, (0.32, 0.56)),
    lark_wharf_plate=D(1.05, 0.05, (0.26, 0.44)), lark_wharf_hit=D(1.08, 0.4, (0.24, 0.32)), lark_wharf_lock=D(1.05, 0, (0.24, 0.42)), lark_wharf_swim=D(1.05, 0.05, (0.26, 0.42)),
    lark_flight=D(1.03, 0, (0.28, 0.50)), lark_flight_leggers=D(1.14, 0.7, (0.13, 0.28)), lark_flight_barge=D(1.05, 0.05, (0.24, 0.42)), lark_flight_ride=D(1.00, 0, (0.32, 0.56)), lark_flight_clear=D(1.04, 0, (0.26, 0.44)),
    lark_dock_divers=D(1.12, 0.6, (0.14, 0.30)), lark_dock_culvert=D(1.04, 0, (0.28, 0.46)), lark_dock_floor=D(1.05, 0.1, (0.24, 0.42)), lark_dock_clear=D(1.05, 0, (0.24, 0.42)), lark_basin=D(1.05, 0.1, (0.26, 0.46)),
    lark_receiver_1=D(1.10, 0.45, (0.18, 0.34)), lark_receiver_hit=D(1.10, 0.55, (0.16, 0.34)), lark_receiver_2=D(1.12, 0.65, (0.14, 0.28)), lark_receiver_pumps=D(1.12, 0.6, (0.14, 0.28)), lark_receiver_3=D(1.12, 0.65, (0.14, 0.30)),
    lark_win8_1=D(1.00, 0.05, (0.36, 0.60)), lark_ebb=D(0.98, 0, (0.38, 0.62)), lark_win8_2=D(0.98, 0, (0.34, 0.62)),
    lark_fished_1=D(1.07, 0.35, (0.24, 0.38)), lark_fished_2=D(1.05, 0.25, (0.26, 0.40)), lark_fished_3=D(1.04, 0.15, (0.28, 0.42)), lark_hurt_race=D(1.06, 0.15, (0.24, 0.40)), lark_hurt_tag=D(1.10, 0.45, (0.18, 0.30)), lark_respawn_8=D(1.03, 0, (0.28, 0.46)),
    # Part nine. Morning again, and she cannot get up. Dry, a little stiff with cold, and it amuses her. What ice does is told slowly, once; robots and the pond are quick; `held` is as short as it can be said; noon is the warmest she has been
    lark_frost_1=D(1.02, 0, (0.28, 0.52)), lark_frost_2=D(1.05, 0.1, (0.24, 0.44)), lark_frost_3=D(1.04, 0.05, (0.28, 0.50)),
    lark_mole=D(1.04, 0.05, (0.28, 0.50)), lark_mole_plate=D(1.05, 0.05, (0.24, 0.42)), lark_mole_hit=D(1.06, 0.4, (0.28, 0.36)), lark_mole_cold=D(1.05, 0.05, (0.24, 0.42)), lark_mole_lip=D(1.05, 0.1, (0.24, 0.42)), lark_mole_clear=D(1.04, 0, (0.26, 0.46)),
    lark_tank_packers=D(1.14, 0.7, (0.13, 0.28)), lark_tank_pit=D(1.06, 0.15, (0.22, 0.38)), lark_tank_held=D(1.12, 0.5, (0.16, 0.28)), lark_tank_floor=D(1.05, 0.05, (0.24, 0.42)), lark_tank_slip=D(1.04, 0, (0.28, 0.50)),
    lark_store=D(1.03, 0, (0.28, 0.46)), lark_store_sealers=D(1.10, 0.5, (0.16, 0.32)), lark_store_tunnel=D(1.04, 0, (0.26, 0.46)), lark_store_sump=D(1.08, 0.35, (0.20, 0.36)), lark_store_lid=D(1.05, 0.2, (0.28, 0.42)), lark_store_clear=D(1.03, 0, (0.30, 0.50)),
    lark_plant=D(1.05, 0.1, (0.24, 0.42)), lark_trustee_1=D(1.10, 0.5, (0.16, 0.32)), lark_trustee_hit=D(1.10, 0.6, (0.18, 0.34)), lark_trustee_2=D(1.10, 0.5, (0.16, 0.32)), lark_trustee_snap=D(1.12, 0.65, (0.16, 0.30)), lark_trustee_3=D(1.11, 0.55, (0.15, 0.30)),
    lark_win9_1=D(1.02, 0.1, (0.32, 0.56)), lark_thaw=D(0.98, 0, (0.38, 0.62)), lark_win9_2=D(0.98, 0, (0.34, 0.64)),
    lark_held_1=D(1.16, 0.95, (0.10, 0.18)), lark_held_2=D(1.12, 0.6, (0.16, 0.26)), lark_held_3=D(1.15, 0.85, (0.12, 0.20)), lark_hurt_hopper=D(1.06, 0.2, (0.24, 0.38)), lark_hurt_seal=D(1.09, 0.4, (0.20, 0.32)), lark_respawn_9=D(1.03, 0, (0.28, 0.46)),
    # Part ten. Noon, breakfast again, and then a long afternoon in one chair. What current does is told slowly and exactly, because she is afraid of it; robots are quick; `shock` is as short as it can be said; the rain is the quietest she has ever been
    lark_demand_1=D(1.03, 0, (0.28, 0.52)), lark_demand_2=D(1.06, 0.15, (0.22, 0.40)), lark_demand_3=D(1.05, 0.05, (0.26, 0.46)),
    lark_pans=D(1.04, 0.05, (0.26, 0.46)), lark_pans_breaker=D(1.05, 0.1, (0.24, 0.42)), lark_pans_hit=D(1.05, 0.4, (0.28, 0.44)), lark_pans_boards=D(1.07, 0.2, (0.20, 0.36)), lark_pans_pipe=D(1.05, 0.05, (0.24, 0.42)), lark_pans_carry=D(1.05, 0.05, (0.26, 0.44)), lark_pans_clear=D(1.03, 0, (0.28, 0.50)),
    lark_cell_walkway=D(1.08, 0.2, (0.20, 0.38)), lark_cell_jumpers=D(1.13, 0.7, (0.14, 0.28)), lark_cell_lead=D(1.13, 0.65, (0.14, 0.28)), lark_cell_aisles=D(1.06, 0.1, (0.24, 0.40)), lark_cell_clear=D(1.04, 0, (0.26, 0.46)),
    lark_yard_condenser=D(1.09, 0.45, (0.18, 0.34)), lark_yard_feet=D(1.08, 0.35, (0.20, 0.36)), lark_yard_chain=D(1.05, 0.1, (0.26, 0.44)), lark_yard_run=D(1.07, 0.5, (0.26, 0.36)), lark_yard_clear=D(1.05, 0, (0.26, 0.44)), lark_tunnel=D(1.03, 0.1, (0.30, 0.52)),
    lark_charge_1=D(1.10, 0.5, (0.16, 0.32)), lark_charge_hit=D(1.10, 0.6, (0.18, 0.34)), lark_charge_2=D(1.10, 0.5, (0.16, 0.32)), lark_charge_surge=D(1.12, 0.65, (0.15, 0.28)), lark_charge_3=D(1.11, 0.55, (0.15, 0.30)),
    lark_win10_1=D(1.03, 0.1, (0.30, 0.54)), lark_earth=D(0.97, 0, (0.46, 0.80)), lark_win10_2=D(0.97, 0, (0.38, 0.68)),
    lark_shock_1=D(1.18, 1.0, (0.10, 0.16)), lark_shock_2=D(1.15, 0.85, (0.12, 0.20)), lark_shock_3=D(1.16, 0.9, (0.12, 0.20)), lark_hurt_bolt=D(1.08, 0.3, (0.22, 0.34)), lark_hurt_fix=D(1.10, 0.45, (0.18, 0.30)), lark_hurt_strike=D(1.06, 0.2, (0.24, 0.40)), lark_respawn_10=D(1.03, 0, (0.28, 0.46)),
    # Part eleven. A wet afternoon and nothing left to be afraid of: she is enjoying herself, and the jokes are drier than anything else in the street. What water does is told slowly; robots are quick; when the rain stops she hardly speaks at all
    lark_letter_1=D(1.02, 0, (0.30, 0.56)), lark_letter_2=D(1.04, 0.05, (0.26, 0.46)), lark_letter_3=D(1.04, 0.1, (0.28, 0.50)),
    lark_close=D(1.04, 0.05, (0.26, 0.48)), lark_close_spout=D(1.05, 0.05, (0.24, 0.44)), lark_close_open=D(1.03, 0.1, (0.34, 0.50)), lark_close_tomb=D(1.07, 0.25, (0.20, 0.36)), lark_close_awning=D(1.05, 0.05, (0.24, 0.42)), lark_close_clear=D(1.04, 0, (0.28, 0.54)),
    lark_nave=D(1.04, 0.05, (0.26, 0.44)), lark_nave_drop=D(1.09, 0.5, (0.22, 0.34)), lark_nave_crypt=D(1.04, 0.05, (0.26, 0.44)), lark_nave_vergers=D(1.11, 0.5, (0.18, 0.34)), lark_nave_big=D(1.10, 0.4, (0.18, 0.34)), lark_nave_gallery=D(1.06, 0.1, (0.22, 0.42)), lark_nave_clear=D(1.03, 0, (0.30, 0.50)),
    lark_chapter_bells=D(1.05, 0.05, (0.26, 0.44)), lark_chapter_ring=D(1.07, 0.45, (0.30, 0.42)), lark_chapter_mason=D(1.08, 0.3, (0.22, 0.42)), lark_chapter_coat=D(1.09, 0.4, (0.18, 0.34)), lark_stair=D(1.03, 0, (0.30, 0.52)),
    lark_crown_1=D(1.10, 0.45, (0.16, 0.32)), lark_crown_hit=D(1.11, 0.65, (0.18, 0.34)), lark_crown_2=D(1.11, 0.5, (0.16, 0.32)), lark_crown_tribute=D(1.15, 0.85, (0.12, 0.20)), lark_crown_3=D(1.11, 0.55, (0.15, 0.30)),
    lark_win11_1=D(1.03, 0.05, (0.30, 0.54)), lark_quiet=D(0.96, 0, (0.60, 0.95)), lark_mirror=D(0.98, 0, (0.40, 0.66)), lark_win11_2=D(0.97, 0, (0.42, 0.74)),
    lark_spout_1=D(1.07, 0.25, (0.22, 0.34)), lark_spout_2=D(1.13, 0.75, (0.16, 0.26)), lark_hurt_load=D(1.06, 0.2, (0.24, 0.38)), lark_hurt_great_seal=D(1.06, 0.25, (0.22, 0.34)), lark_hurt_writ=D(1.07, 0.25, (0.24, 0.40)), lark_respawn_11=D(1.03, 0, (0.28, 0.46)),
    # Part twelve. A clear morning at sea and a job of her own. She is at ease and rather proud of it, and the magnet amuses her; the lessons are slow and exact, `jump` is not. Once the bell is back she takes her time over every word
    lark_buoy_1=D(1.02, 0, (0.30, 0.58)), lark_buoy_2=D(1.04, 0.05, (0.26, 0.46)), lark_buoy_3=D(1.05, 0.05, (0.24, 0.44)), lark_buoy_4=D(1.04, 0.05, (0.26, 0.48)),
    lark_after=D(1.04, 0.05, (0.26, 0.44)), lark_after_bend=D(1.04, 0.1, (0.26, 0.44)), lark_after_bent=D(1.05, 0.4, (0.32, 0.48)), lark_after_scrap=D(1.05, 0.1, (0.24, 0.42)), lark_after_cut=D(1.05, 0.05, (0.26, 0.42)), lark_after_walk=D(1.04, 0.05, (0.26, 0.48)), lark_after_walked=D(1.03, 0.1, (0.30, 0.50)), lark_after_clear=D(1.04, 0, (0.28, 0.48)),
    lark_hold=D(1.05, 0.15, (0.22, 0.42)), lark_hold_lane=D(1.09, 0.45, (0.18, 0.34)), lark_hold_taken=D(1.04, 0.3, (0.40, 0.52)), lark_hold_brass=D(1.07, 0.25, (0.20, 0.40)), lark_hold_pin=D(1.12, 0.65, (0.15, 0.28)), lark_hold_big=D(1.09, 0.4, (0.18, 0.38)), lark_hold_side=D(1.04, 0.05, (0.26, 0.46)), lark_hold_clear=D(1.0, 0, (0.46, 0.70)),
    lark_tier=D(1.04, 0.05, (0.26, 0.44)), lark_tier_keeper=D(1.07, 0.25, (0.24, 0.46)), lark_tier_turned=D(1.08, 0.45, (0.20, 0.38)), lark_tier_grenade=D(1.08, 0.45, (0.24, 0.40)), lark_tier_big=D(1.09, 0.4, (0.18, 0.34)), lark_tier_clear=D(1.03, 0, (0.30, 0.50)), lark_gantry=D(1.03, 0, (0.30, 0.54)),
    lark_lift_1=D(1.09, 0.45, (0.16, 0.32)), lark_lift_2=D(1.10, 0.5, (0.16, 0.30)), lark_lift_plating=D(1.13, 0.75, (0.14, 0.24)), lark_lift_3=D(1.10, 0.5, (0.16, 0.30)), lark_lift_letgo=D(0.97, 0, (0.52, 0.80)),
    lark_win12_1=D(1.0, 0, (0.36, 0.62)), lark_buoy_bell=D(0.96, 0, (0.60, 0.90)), lark_compass=D(0.97, 0, (0.52, 0.76)), lark_win12_2=D(0.98, 0, (0.40, 0.68)),
    lark_lane_1=D(1.07, 0.25, (0.22, 0.36)), lark_lane_2=D(1.13, 0.75, (0.14, 0.24)), lark_hurt_drop=D(1.05, 0.2, (0.24, 0.38)), lark_hurt_return=D(1.07, 0.3, (0.22, 0.36)), lark_respawn_12=D(1.03, 0, (0.28, 0.46)))
# Lines that can fall while one stands on the skiff: on the way in, in the crossings, under the ship, and after she has caught somebody
DECK = ('lark_skiff_1', 'lark_skiff_blister', 'lark_skiff_blister_hit', 'lark_skiff_belly', 'lark_skiff_stern', 'lark_back', 'lark_back_adjusters', 'lark_back_gap', 'lark_writer_2', 'lark_writer_doors', 'lark_over_1', 'lark_over_2', 'lark_over_3', 'lark_hurt_ballast', 'lark_respawn_7')
# He is in no hurry. Everybody comes to him in the end. The pauses are where a hand would be laid on one's arm
SORRY = dict(writer_notice=D(0.92, 0, (0.50, 0.72)), writer_remedy=D(0.92, 0, (0.48, 0.70)), writer_gas=D(0.93, 0, (0.55, 0.70)), writer_keel=D(0.93, 0, (0.55, 0.75)), writer_back=D(0.93, 0, (0.50, 0.70)),
    writer_boss_1=D(0.92, 0, (0.50, 0.70)), writer_p1=D(0.90, 0, (0.70, 0.80)), writer_boss_2=D(0.93, 0, (0.50, 0.68)), writer_p2=D(0.92, 0, (0.60, 0.75)), writer_boss_3=D(0.92, 0, (0.50, 0.70)), writer_die=D(0.86, 0, (0.9, 1.3)))
FORE = dict(foreman_hello=D(0.96, 0, (0.34, 0.5)), foreman_refinery=D(0.97, 0, (0.34, 0.5)), foreman_sever=D(0.96, 0, (0.4, 0.6)), foreman_trucks=D(0.94), foreman_crane=D(0.96, 0, (0.4, 0.62)), foreman_gundeck=D(0.97),
    foreman_boss_1=D(0.95), foreman_boss_2=D(0.8), foreman_p1_a=D(0.97), foreman_p1_b=D(0.97, 0, (0.32, 0.5)), foreman_arm=D(0.95), foreman_p3=D(0.95), foreman_die=D(0.86, 0, (0.5, 0.7)))
# She never hurries and never rises: even speed, even pauses, as if reading down a column.
AUDIT = dict(auditor_hello=D(0.95, 0, (0.38, 0.5)), auditor_slag=D(0.95, 0, (0.42, 0.5)), auditor_foundry=D(0.93, 0, (0.46, 0.56)),
    auditor_boss_1=D(0.93, 0, (0.5, 0.62)), auditor_p1=D(0.94, 0, (0.5, 0.62)), auditor_p2=D(0.88), auditor_p3=D(0.84), auditor_die=D(0.78, 0, (0.8, 0.95)))
# Every sentence is an announcement: brisk inside, then a pause exactly as long as the last one. It is not in a hurry; the trains are.
DISP = dict(dispatch_call=D(1.04, 0, (0.40, 0.46)), dispatch_throat=D(1.04, 0, (0.42, 0.48)), dispatch_sorting=D(1.0, 0, (0.55, 0.62)), dispatch_depot=D(1.0, 0, (0.52, 0.6)),
    dispatch_boss_1=D(1.0, 0, (0.46, 0.52)), dispatch_p1=D(1.02, 0, (0.40, 0.44)), dispatch_p2=D(0.98, 0, (0.55, 0.62)), dispatch_p3=D(0.96, 0, (0.50, 0.58)), dispatch_die=D(0.86, 0, (0.75, 0.9)))
# A counter clerk with the ledger open. She never hurries; the pauses are where she turns the page. Dead level, and a shade slower once she can be seen
OFF = dict(office_notice=D(0.98, 0, (0.40, 0.56)), office_halt=D(1.0, 0, (0.42, 0.52)), office_rows=D(0.97, 0, (0.42, 0.58)), office_works=D(0.98, 0, (0.44, 0.54)),
    office_boss_1=D(0.97, 0, (0.46, 0.6)), office_p1=D(0.96, 0, (0.5, 0.58)), office_p2=D(0.94), office_p3=D(0.95, 0, (0.46, 0.56)), office_die=D(0.88, 0, (0.7, 0.95)), office_closed=D(0.96, 0, (0.5, 0.6)),
    office_meeting=D(0.98, 0, (0.40, 0.56)), office_hq_lobby=D(0.98, 0, (0.40, 0.52)), office_hq_records=D(0.96, 0, (0.40, 0.54)), office_hq_counting=D(0.97, 0, (0.42, 0.54)),
    office_hq_board=D(0.95, 0, (0.46, 0.62)), office_hq_minutes_1=D(0.96), office_hq_minutes_2=D(0.96), office_hq_minutes_3=D(0.95, 0, (0.5, 0.64)), office_hq_adjourned=D(0.93, 0, (0.56, 0.8)),
    office_pit=D(0.94, 0, (0.50, 0.70)), office_pit_order=D(0.94, 0, (0.50, 0.72)), office_pit_landing=D(0.95, 0, (0.46, 0.62)), office_pit_beltroad=D(0.94, 0, (0.50, 0.70)), office_pit_rooms=D(0.95, 0, (0.46, 0.62)), office_pit_main=D(0.93, 0, (0.54, 0.78)),
    office_pit_stop=D(0.92, 0, (0.60, 0.80)), office_pit_last=D(0.91, 0, (0.64, 0.90)),
    office_ship=D(0.93, 0, (0.52, 0.76)), office_ship_2=D(0.93, 0, (0.56, 0.80)), office_stern=D(0.96, 0, (0.46, 0.66)), office_keel=D(0.96, 0, (0.46, 0.66)), office_back=D(0.94, 0, (0.50, 0.70)), office_writer_3=D(0.96, 0, (0.44, 0.60)),
    office_sign=D(0.91, 0, (0.60, 0.95)), office_settled=D(0.93, 0, (0.54, 0.78)),
    office_cut=D(0.95, 0, (0.50, 0.72)), office_cut_2=D(0.95, 0, (0.52, 0.74)), office_wharf=D(0.96, 0, (0.46, 0.64)), office_flight=D(0.94, 0, (0.52, 0.76)), office_dock=D(0.93, 0, (0.52, 0.76)), office_basin=D(0.95, 0, (0.50, 0.70)),
    office_receiver_3=D(0.97, 0, (0.42, 0.58)), office_lot=D(0.94, 0, (0.52, 0.74)), office_last=D(0.92, 0, (0.60, 0.90)),
    office_frost=D(0.95, 0, (0.50, 0.72)), office_frost_2=D(0.94, 0, (0.54, 0.80)), office_mole=D(0.95, 0, (0.52, 0.78)), office_tankroom=D(0.95, 0, (0.50, 0.70)), office_store=D(0.94, 0, (0.52, 0.76)), office_plant=D(0.95, 0, (0.50, 0.72)),
    office_trustee_3=D(0.95, 0, (0.50, 0.80)), office_thaw=D(0.92, 0, (0.62, 0.92)),
    office_demand=D(0.94, 0, (0.52, 0.78)), office_demand_2=D(0.94, 0, (0.52, 0.76)), office_pans=D(0.95, 0, (0.50, 0.74)), office_cellhouse=D(0.95, 0, (0.50, 0.72)), office_yard=D(0.95, 0, (0.52, 0.80)), office_tunnel=D(0.94, 0, (0.52, 0.78)),
    office_charge_3=D(0.95, 0, (0.50, 0.76)), office_earth=D(0.92, 0, (0.58, 0.88)), office_rain=D(0.90, 0, (0.66, 0.96)),
    office_letter=D(0.94, 0, (0.52, 0.78)), office_letter_2=D(0.92, 0, (0.60, 0.88)), office_close=D(0.95, 0, (0.50, 0.74)), office_nave=D(0.95, 0, (0.50, 0.76)), office_chapter=D(0.94, 0, (0.52, 0.80)), office_stair=D(0.94, 0, (0.54, 0.82)),
    office_crown_3=D(0.96, 0, (0.46, 0.68)), office_disclaim=D(0.92, 0, (0.58, 0.90)), office_mirror=D(0.90, 0, (0.70, 1.00)),
    office_buoy=D(0.94, 0, (0.52, 0.80)), office_after=D(0.95, 0, (0.50, 0.78)), office_tier=D(0.93, 0, (0.56, 0.84)), office_gantry=D(0.95, 0, (0.50, 0.76)), office_lift_3=D(0.96, 0, (0.46, 0.70)), office_letgo=D(0.91, 0, (0.66, 0.96)))
# Hearty: he runs at the first word and is sorry when a sentence is over. In the fight the lines are as short as the time there is
HOY = dict(lift_hail=D(1.10, 0, (0.30, 0.44)), lift_hail_2=D(1.08, 0, (0.32, 0.46)), lift_hold=D(1.08, 0, (0.32, 0.46)), lift_tier=D(1.06, 0, (0.34, 0.48)), lift_boss_1=D(1.08, 0, (0.30, 0.42)), lift_drop=D(1.18, 0, (0.14, 0.20)), lift_chain=D(1.14, 0, (0.20, 0.26)), lift_rivet=D(1.16, 0, (0.18, 0.24)), lift_salvage=D(1.18, 0, (0.14, 0.20)), lift_sweep=D(1.16, 0, (0.18, 0.26)),
    lift_strip=D(1.08, 0, (0.28, 0.38)), lift_p1=D(1.02, 0, (0.40, 0.54)), lift_boss_2=D(1.08, 0, (0.28, 0.42)), lift_foot=D(1.12, 0, (0.24, 0.32)), lift_hurt=D(1.12, 0, (0.22, 0.30)), lift_p2=D(1.03, 0, (0.38, 0.54)), lift_boss_3=D(1.08, 0, (0.28, 0.40)), lift_open=D(1.14, 0, (0.20, 0.28)), lift_die=D(0.96, 0, (0.80, 1.05)))
# Numbers are said as one writes them. gap: the stroke of a pencil, always about the same; `receiver_p2` is the only time it is not
LOTS = dict(receiver_notice=D(1.24, 0, (0.26, 0.32)), receiver_notice_2=D(1.24, 0, (0.26, 0.32)), receiver_flight=D(1.24, 0, (0.26, 0.32)), receiver_dock=D(1.24, 0, (0.26, 0.32)), receiver_boss_1=D(1.26, 0, (0.26, 0.32)), receiver_p1=D(1.22),
    receiver_boss_2=D(1.26, 0, (0.25, 0.30)), receiver_p2=D(1.26, 0, (0.26, 0.62)), receiver_boss_3=D(1.27, 0, (0.25, 0.30)), receiver_die=D(1.0, 0, (1.15, 1.15)))
# He has had sixty years. gap: long enough for a client to reconsider; the shorter ones are where he can be shot at
KEPT = dict(trustee_notice=D(0.84, 0, (0.55, 0.75)), trustee_notice_2=D(0.83, 0, (0.58, 0.80)), trustee_tankroom=D(0.84, 0, (0.55, 0.75)), trustee_store=D(0.82, 0, (0.58, 0.82)), trustee_boss_1=D(0.84, 0, (0.50, 0.65)), trustee_p1=D(0.84, 0, (0.60, 0.70)),
    trustee_boss_2=D(0.84, 0, (0.50, 0.66)), trustee_p2=D(0.82, 0, (0.60, 0.80)), trustee_boss_3=D(0.82, 0, (0.58, 0.80)), trustee_die=D(0.78, 0, (0.8, 0.8)))
# He has all afternoon. gap: how long the cylinder turns between two sentences; `say` splits a sentence where one half of it has to be a groove he comes back to
# Every caller gets the same time. gap: long enough to be sure that you have been listened to; never a different one, not even at the end
HOLD10 = dict(charge_notice=D(0.93, 0, (0.46, 0.60)), charge_notice_2=D(0.92, 0, (0.48, 0.62)), charge_cellhouse=D(0.94, 0, (0.44, 0.56)), charge_yard=D(0.93, 0, (0.46, 0.58)), charge_boss_1=D(0.94, 0, (0.42, 0.54)), charge_taunt_1=D(0.95, 0, (0.40, 0.50)), charge_p1=D(0.94, 0, (0.46, 0.54)),
    charge_boss_2=D(0.92, 0, (0.48, 0.62)), charge_taunt_2=D(0.95, 0, (0.40, 0.50)), charge_p2=D(0.92, 0, (0.50, 0.62)), charge_boss_3=D(0.92, 0, (0.48, 0.60)), charge_die=D(0.88, 0, (0.95, 0.95)))
# Nobody has ever hurried it. gap: as long as it takes everybody present to have agreed
THRONE = dict(crown_notice=D(0.90, 0, (0.55, 0.75)), crown_notice_2=D(0.90, 0, (0.55, 0.78)), crown_nave=D(0.91, 0, (0.52, 0.70)), crown_chapter=D(0.91, 0, (0.50, 0.68)), crown_boss_1=D(0.92, 0, (0.46, 0.62)), crown_taunt_1=D(0.92, 0, (0.60, 0.66)), crown_p1=D(0.90, 0, (0.66, 0.74)),
    crown_boss_2=D(0.90, 0, (0.50, 0.66)), crown_taunt_2=D(0.93, 0, (0.46, 0.60)), crown_p2=D(0.88, 0, (0.80, 0.90)), crown_boss_3=D(0.91, 0, (0.50, 0.66)), crown_die=D(0.86, 0, (1.05, 1.15)))
OLD = dict(chair_boss_1=D(0.84, 0, (0.55, 0.75)), chair_governor_1=D(0.86, 0, (0.5, 0.5)), chair_governor_2=D(0.86, 0, (0.5, 0.5)), chair_item_1=D(0.86, 0, (0.45, 0.6)), chair_boss_2=D(0.85, 0, (0.5, 0.65)), chair_housing_1=D(0.88), chair_housing_2=D(0.88), chair_item_2=D(0.86, 0, (0.45, 0.6)),
    chair_boss_3=D(0.86, 0, (0.45, 0.45), 'Item three. Any other business. There being none. The timetable will resume. New paragraph. There being none. There being none.'), chair_order=D(0.88, 0, (0.4, 0.4)), chair_die=D(0.86, 0, (0.55, 0.7)))
VAULT = [l['id'] for l in SCRIPT if l['speaker'] == 'OFFICE']; VAULT = set(VAULT[VAULT.index('office_boss_1'):VAULT.index('office_closed') + 1]) if 'office_boss_1' in VAULT else set()  # part four only
TABLE = [l['id'] for l in SCRIPT if l['speaker'] == 'OFFICE']; TABLE = set(TABLE[TABLE.index('office_hq_board'):]) if 'office_hq_board' in TABLE else set()
TOWER = [l['id'] for l in SCRIPT if l['speaker'] == 'DISPATCH']; TOWER = set(TOWER[TOWER.index('dispatch_boss_1'):]) if 'dispatch_boss_1' in TOWER else set()
CRANE = [l['id'] for l in SCRIPT if l['speaker'] == 'AUDITOR']; CRANE = set(CRANE[CRANE.index('auditor_boss_1'):]) if 'auditor_boss_1' in CRANE else set()
BOSS = [l['id'] for l in SCRIPT if l['speaker'] == 'FOREMAN']; BOSS = set(BOSS[BOSS.index('foreman_boss_1'):]) if 'foreman_boss_1' in BOSS else set()

_k = None
def speak(text, voice, speed, lang):
    """Cached raw take at 44.1 kHz. voice: {name: weight}."""
    global _k; key = hashlib.sha1(json.dumps([text, voice, round(speed, 3), lang]).encode()).hexdigest()[:14]; f = RAW / f'{key}.wav'
    if not f.exists():
        if _k is None: from kokoro_onnx import Kokoro; _k = Kokoro(str(MODELS / 'kokoro.onnx'), str(MODELS / 'voices.bin'))
        v = sum(w * _k.voices[n] for n, w in voice.items()); s, sr = _k.create(text, voice=v.astype(np.float32), speed=speed, lang=lang); import soundfile as sf; sf.write(str(f), s, sr, subtype='FLOAT')
    x = read_wav(f); return x / max(np.percentile(np.abs(x), 99.5), 1e-6) * 0.5
def pauses(x, lo, hi):
    """Trim the ends and pull every pause longer than 110 ms into lo..hi seconds. Timing is most of a dry delivery."""
    w = N(0.01); m = len(x) // w; e = np.sqrt((x[:m * w].reshape(m, w) ** 2).mean(1)); th = np.percentile(e, 92) * db(-34); on = e > th; i = np.nonzero(on)[0]; a, b = max(0, i[0] - 2), min(m, i[-1] + 6); out = []; k = a; s = a
    while k < b:
        if not on[k]:
            j = k
            while j < b and not on[j]: j += 1
            if j - k >= 11 and j < b:
                want = min(max((j - k) * 0.01, lo), hi); keep = N(min(want / 2, (j - k) * 0.005)); out.append(fades(x[s * w:k * w + keep], 0.002 if out else 0.004, 0.015)); out.append(np.zeros(max(0, N(want) - 2 * keep))); s = j - keep // w
            k = j
        else: k += 1
    out.append(fades(x[max(0, s) * w:b * w], 0.004, 0.03)); return np.concatenate(out)

def vocode(x, carrier, bands=20, lo=110, hi=7600):
    e = np.geomspace(lo, hi, bands + 1); return sum(unit(bp(carrier, a, b, 2)) * smooth(follow(bp(x, a, b, 2), 0.004, 0.02), 0.006) for a, b in zip(e[:-1], e[1:]))

def lark(x, d, r):
    u = d['u']; x = comp(hp(x, 140), -24, 5, 0.004, 0.09); x = rubber(x, 0.7 * u, 1, True) if u > 0.3 else x; x = peak(peak(x, 2300, 5, 0.8), 380, -2, 1); x = lp(hp(x, 330, 4), 3700, 6); x = x / np.percentile(np.abs(x), 99.7)
    x = sat(x, 1.5 + 1.3 * u, 0.18); x = lp(hp(x, 280, 2), 3900, 6); x = unit(x) * 0.2 * db(1.5 * u)
    pre, post = 0.13, 0.2; n = N(pre) + len(x) + N(post); t = np.arange(n) / SR; key = curve(n / SR, (0, 0), (0.012, 0), (0.016, 1), (n / SR - 0.075, 1), (n / SR - 0.072, 0)); sp = np.zeros(n); add(sp, x, pre)
    # Cockpit: hiss, a small turbine whining behind the microphone, wind buffeting; louder while nobody talks (the radio's automatic gain).
    agc = 1 - 0.55 * smooth(np.minimum(follow(sp, 0.01, 0.25) * 4, 1), 0.02); hiss = bp(white(n / SR, r), 500, 3600, 2) * 0.012; w = 1 + 0.006 * wander(n / SR, 3, r); tur = (sine(742 * w) + 0.6 * sine(1484 * w) + 0.35 * sine(2230 * w)) * 0.0035; buf = bp(brown(n / SR, r), 280, 900) * (0.55 + 0.45 * wander(n / SR, 7, r)) * 0.010
    crack = np.zeros(n); ev = scatter(n / SR, 9 + 10 * u, r).astype(int); crack[ev] = r.normal(0, 0.10, len(ev)); crack = bp(crack, 700, 3500); bed = (hiss * 1.4 + tur + buf + crack) * agc
    # Dropouts: a few short fades where the voice is loud and sustained, never through a consonant onset.
    g = np.ones(n); e = follow(sp, 0.02, 0.05)
    for _ in range(r.poisson(0.32 * n / SR)):
        c = int(r.uniform(0.2, 0.9) * n); L = r.uniform(0.03, 0.07); i = np.arange(max(0, c - N(L)), min(n, c + N(L)))
        if e[i].min() > 0.05: g[i] *= 1 - r.uniform(0.35, 0.6) * (0.5 + 0.5 * np.cos(np.pi * (i - c) / N(L)))
    y = (sp * g + bed * (1 + 1.6 * (1 - g))) * key
    sq = bp(white(0.11, r), 900, 3800) * dec(0.11, 0.028, 0.002) * 0.20; add(y, sq, 0.016); y[N(0.016)] += 0.35; e2 = n / SR - 0.075 - 0.095; add(y, bp(white(0.095, r), 700, 3800) * curve(0.095, (0, 0), (0.006, 1), (0.07, 0.8), (0.094, 0.5), (0.095, 0)) * 0.13, e2); add(y, bp(hitpulse(N(0.05), 0, 0.0004, 1.0), 400, 3500) * 0.9, e2 + 0.095)
    return limit(hp(lp(y, 4600, 4), 210, 2), -1.0)

def speaker(x, lo, hi, horn=()):
    x = lp(hp(x, lo, 3), hi, 4)
    for f, g, q in horn: x = peak(x, f, g, q)
    return x
def foreman(x, d, r):
    """Clean first; the machine is a monotone twin underneath and a short steel comb."""
    x = comp(hp(x, 70), -24, 3, 0.006, 0.12); n = len(x); car = saw(82.4 * (1 + 0.002 * wander(n / SR, 2, r))) + 0.7 * saw(123.6, n / SR) + 0.25 * white(n / SR, r); v = unit(lp(vocode(x, car), 5200)) * rms(x); m = x + 0.34 * v; k = N(0.0073); m[k:] += 0.24 * hp(x, 500)[:-k]
    m = sat(m / np.percentile(np.abs(m), 99.8), 1.1, 0.1); m = speaker(m, 105, 7200, ((210, 2.5, 0.9), (1500, 2, 1.0), (3400, 3, 1.2))); m = np.concatenate([np.zeros(N(0.03)), m, np.zeros(N(0.55))]); ir = decay_ir(0.5, [(250, 0.35, 0.8), (1000, 0.42, 1), (4000, 0.25, 0.7)], r, 1, 0.012); wet = conv(m, ir)[:len(m)]; wet = unit(wet) * rms(m); y = m + 0.13 * wet
    add(y, lp(m, 2600), 0.083, 0.13); add(y, lp(m, 1700), 0.171, 0.07); y += 0.0016 * bp(sine(50, len(y) / SR) + 0.6 * sine(150, len(y) / SR) + 0.3 * sine(250, len(y) / SR), 40, 400) * curve(len(y) / SR, (0, 0), (0.05, 1), (len(y) / SR - 0.3, 1), (len(y) / SR, 0)); return limit(hp(tail(y, -52), 45, 2), -1.0)
def foreman_boss(x, d, r):
    """The excavator speaks. The words live in a clean band above 1 kHz that nothing else touches; size comes from an octave-down twin,
    a growling chord and hull resonance below it, and from steel and echoes that swell only where he pauses."""
    x = comp(hp(x, 60), -26, 5, 0.004, 0.10); x = rate(x, 2 ** (BOSS_DROP / 12)); n = len(x); dur = n / SR; e = smooth(np.minimum(follow(x, 0.01, 0.12) / np.percentile(np.abs(x), 97), 1), 0.03)
    low = fit(rubber(x, -12), n); low = lp(sat(unit(lp(low, 700)) * 0.6, 1.8, 0.2), 620, 3); growl = 1 - 0.38 * (0.5 + 0.5 * np.sin(phase(31 * (1 + 0.1 * wander(dur, 4, r))))); car = saw(41.2 * (1 + 0.004 * wander(dur, 3, r))) + 0.8 * saw(43.65, dur) + 0.5 * saw(61.7, dur); voc = lp(vocode(x, car, 16, 80, 1500), 1300, 3)
    clear = peak(peak(hp(x, 700, 2), 2600, 6, 0.8), 4800, 4, 1.0); y = unit(x) * 0.8 + unit(clear) * 0.75 + unit(low) * growl * 0.75 + unit(voc) * 0.34; y = sat(y * 0.36, 1.35, 0.1); y = lowshelf(y, 130, 4); post = np.zeros(N(2.4)); pre = np.zeros(N(BOSS_PRE)); y = np.concatenate([pre, y, post]); gap = 1 - 0.72 * np.concatenate([pre, e, post])
    modes = join(bar(97, r, 1.1, 900, ratios=DISC), bar(163, r, 0.9, 1200, ratios=DISC), bar(271, r, 0.7, 1500, ratios=DISC)); steel = unit(lp(ring(hp(y, 80), modes), 2200)) * rms(y); hall = decay_ir(2.2, [(125, 2.0, 0.8), (500, 1.8, 1), (2000, 1.0, 0.5), (6000, 0.4, 0.2)], r, 1, 0.07, 0.04); wet = unit(conv(y, hall)[:len(y)]) * rms(y); w = 0.34 * steel + 0.42 * wet
    for t, g, f in ((0.31, 0.42, 2200), (0.56, 0.28, 1500), (0.93, 0.16, 1000)): add(w, lp(y, f), t, g)
    return limit(hp(tail(lp(y + w * gap * 0.62, 10000), -46, 0.4), 38, 2), -1.0)
BOSS_DROP, BOSS_PRE = -2.6, 0.04
def exact(x, keep=0.45, semis=0.0):
    """Take most of the melody out of a voice: its pitch keeps only `keep` of its distance from the middle. Vowels stay where they were."""
    import warnings; warnings.simplefilter('ignore'); import pyworld as pw
    x = A(x); f, t = pw.harvest(x, SR, f0_floor=85, f0_ceil=420); f = pw.stonemask(x, f, t, SR); sp, ap = pw.cheaptrick(x, f, t, SR), pw.d4c(x, f, t, SR); v = f > 0; m = np.median(np.log(f[v])); f[v] = np.exp(m + (np.log(f[v]) - m) * keep) * 2 ** (semis / 12); return fit(pw.synthesize(f, sp, ap, SR), len(x))
def counter(r, f=2100):
    """One digit of a mechanical counter going over."""
    c = lambda k, g: norm(ring(hitpulse(N(0.09), 0.001, 0.0002), bar(f * k, r, 0.02, 5000)), 0) * g; return mix((c(1, 0.8), 1), (c(0.62, 1), 1, 0.034), (thump(0.05, 260, 150, 0.006, 0.012), 0.5, 0.034))
def auditor(x, d, r):
    """The Vesper's speakers: newer than the Meridian's, narrow, hard on top; every word lands between two clicks of the counter."""
    x = comp(hp(x, 110), -26, 4, 0.004, 0.10); n = len(x); car = pulse(np.full(n, 185.0), width=0.12) + 0.6 * pulse(np.full(n, 277.2), width=0.12); v = unit(hp(vocode(x, car, 22, 180, 7600), 300)) * rms(x); m = x + 0.20 * v; k = N(0.0041); m[k:] += 0.20 * hp(x, 900)[:-k]
    m = sat(m / np.percentile(np.abs(m), 99.8), 1.05, 0.05); m = speaker(m, 165, 7400, ((310, -2, 1.0), (1900, 2.5, 1.0), (3600, 4, 1.1))); m = np.concatenate([np.zeros(N(0.17)), m, np.zeros(N(0.62))]); L = len(m) / SR; y = m.copy()
    for j, (g, f) in enumerate(((0.12, 3600), (0.075, 2700), (0.045, 2000))): add(y, lp(m, f), 0.15625 * (j + 1), g)  # the deck answers in sixteenths of the score
    ck = lp(hp(counter(r), 300), 5000); pk = np.abs(m).max(); add(y, ck, 0.0, 0.30 * pk); add(y, ck, 0.17 + n / SR + 0.10, 0.22 * pk); y += 0.0013 * (sine(100, L) + 0.5 * sine(400, L)) * curve(L, (0, 0), (0.03, 1), (L - 0.25, 1), (L, 0)); return limit(hp(tail(y, -52), 60, 2), -1.0)
def auditor_boss(x, d, r):
    """The straddle crane speaks: her own voice, untouched in pitch, on top of rails that ring in fifths with every syllable.
    Weight comes from a steady tone an octave under her that follows the words like a relay, and from the bridge repeating her in even steps."""
    x = comp(hp(x, 100), -28, 6, 0.003, 0.09); n = len(x); dur = n / SR; e = smooth(np.minimum(follow(x, 0.008, 0.10) / np.percentile(np.abs(x), 97), 1), 0.02); f = 92.5
    low = unit(lp(vocode(x, saw(f, dur) + 0.7 * saw(f * 1.5, dur) + 0.5 * saw(f * 0.5, dur), 14, 70, 1200), 700, 3)); car = sum(pulse(np.full(n, f * k), width=0.1) for k in (2, 3, 4.02)); met = unit(hp(vocode(x, car, 24, 220, 8000), 400)); clear = unit(peak(hp(x, 800, 2), 2900, 6, 0.8))
    y = unit(x) * 0.62 + clear * 0.80 + low * 0.62 + met * 0.30; y = sat(y * 0.36, 1.35, 0.05); post, pre = np.zeros(N(2.6)), np.zeros(N(0.05)); y = np.concatenate([pre, y, post]); gap = 1 - 0.74 * np.concatenate([pre, e, post])
    rails = (f * np.array([2, 2.006, 3, 3.01, 4, 6, 6.02, 8, 9, 12, 16.1]), np.array([1, .9, .9, .8, .6, .7, .6, .4, .45, .35, .2]), np.array([1.9, 1.8, 1.7, 1.6, 1.4, 1.2, 1.2, 0.9, 0.8, 0.6, 0.4])); steel = unit(lp(ring(hp(y, 150), rails), 4200)) * rms(y); hall = decay_ir(2.4, [(160, 1.6, 0.5), (500, 2.0, 0.9), (2000, 1.7, 0.9), (6000, 0.8, 0.45)], r, 1, 0.05, 0.03); wet = unit(conv(hp(y, 160), hall)[:len(y)]) * rms(y); w = 0.42 * steel + 0.36 * wet
    for j, (g, fc) in enumerate(((0.40, 3400), (0.27, 2600), (0.18, 1900), (0.10, 1400))): add(w, hp(lp(y, fc), 200), 0.3125 * (j + 1), g)
    return limit(hp(tail(highshelf(lp(y + w * gap * 0.66, 9500), 6000, -4), -46, 0.5), 38, 2), -1.0)
def sentences(text, voice, speed, gap, r):
    """One take per sentence, set down with even gaps: run together, the model hurries over the full stops of short announcements."""
    import re
    out = []
    for t in re.findall(r'[^.!?]+[.!?]', text): out += [pauses(speak(t.strip(), voice, speed, 'en-gb'), 0.14, 0.2), np.zeros(N(r.uniform(*gap)))]
    return np.concatenate(out[:-1])
def clipped(x):
    """Consonants land, vowels stop: the end of every syllable is cut a little short, as people who announce trains do."""
    e = follow(x, 0.004, 0.030); slow = smooth(follow(x, 0.02, 0.16), 0.02); return x * np.clip(0.5 + 1.2 * (e / np.maximum(slow, 1e-4)) ** 1.5, 0.5, 1.0)
def horns_of(y, r, taps_, wet_=0.10):
    """The same words from every pole in the yard, each a little later and duller than the last."""
    out = y.copy(); [add(out, hp(lp(y, f), 350), t, g) for t, g, f in taps_]; ir = decay_ir(1.6, [(300, 1.0, .7), (900, 1.3, 1), (2500, .8, .6)], r, 1, 0.06, 0.05); w = conv(hp(y, 300), ir)[:len(y)]; return out + wet_ * unit(w) * rms(y)
def dispatch(x, d, r):
    x = clipped(comp(hp(x, 120), -26, 5, 0.003, 0.09)); x = x / np.percentile(np.abs(x), 99.7); m = sat(np.concatenate([np.zeros(N(0.22)), x, np.zeros(N(1.0))]), 1.5, 0.12); m = speaker(m, 340, 4900, ((1150, 4, 1.4), (2350, 5, 1.4), (3500, 4, 1.8))); m = m + 0.03 * ring(m, bar(742, r, 0.10, 2600, ratios=DISC[:6])); L = len(m) / SR; pk = np.abs(m).max()
    y = horns_of(m, r, ((0.082, 0.13, 3000), (0.171, 0.10, 2300), (0.305, 0.075, 1800), (0.46, 0.05, 1400)), 0.09); key = lambda g: lp(counter(r, 1500) * g, 4000); add(y, key(0.34 * pk), 0.0); add(y, key(0.24 * pk), L - 0.92)
    hum = bp(sine(100, L) + 0.6 * sine(200, L) + 0.5 * sine(700, L) + 0.3 * white(L, r), 90, 3000) * 0.0022 * curve(L, (0, 0), (0.02, 1), (L - 0.92, 1), (L - 0.88, 0), (L, 0)); return limit(hp(tail(y + hum, -48, 0.3), 80, 2), -1.0)
def dispatch_boss(x, d, r, dying=False):
    """The tower speaks: nearer, the same good manners. Struck gong bars ring on B and G with every word, relays answer in the gaps, the mains hums with it."""
    x = clipped(comp(hp(x, 110), -28, 6, 0.003, 0.08)); x = x / np.percentile(np.abs(x), 99.7)
    if dying: n0 = len(x); u = np.arange(int(n0 * 1.4)) / n0; sp = 1 - 0.42 * np.clip((u - 0.45) / 0.75, 0, 1) ** 1.3; p = np.cumsum(sp); p = p[p < n0 - 2]; x = warp(x, p)
    n = len(x); dur = n / SR; e = smooth(np.minimum(follow(x, 0.008, 0.09) / np.percentile(np.abs(x), 97), 1), 0.02); car = sum(pulse(np.full(n, f), width=0.16) for f in (196.0, 246.94, 392.6)); voc = unit(hp(vocode(x, car, 22, 170, 7000), 260)); clear = unit(peak(hp(x, 800, 2), 2700, 6, 0.8)); y = unit(x) * 0.70 + clear * 0.85 + voc * 0.10; y = sat(y * 0.36, 1.35, 0.06); y = speaker(y, 170, 7600, ((1150, 3, 1.2), (2350, 2.5, 1.2)))
    pre, post = np.zeros(N(0.30)), np.zeros(N(2.2)); y = np.concatenate([pre, y, post]); e = np.concatenate([pre, e, post]); gap = 1 - 0.90 * e; L = len(y) / SR; lv = rms(y[N(0.3):N(0.3) + n]); G, B = 392.0, 493.88
    bars = (np.array([G / 2, B / 2, G, B, G * 2, B * 2, G * 2.756, B * 2.756]), np.array([.5, .5, 1, 1, .6, .5, .35, .3]), np.array([1.3, 1.3, 1.2, 1.1, .7, .6, .4, .4])); st = unit(ring(hp(y, 180), bars)) * lv; hall = decay_ir(2.0, [(200, 1.2, .5), (600, 1.7, 1), (2200, 1.2, .8), (6000, .5, .3)], r, 1, 0.05, 0.03); w = 0.24 * st + 0.26 * unit(conv(hp(y, 200), hall)[:len(y)]) * lv
    for t, g, f in ((0.085, 0.17, 3400), (0.19, 0.14, 2500), (0.36, 0.11, 1900)): add(w, hp(lp(y, f), 260), t, g)
    und = np.zeros(len(y)); gong = lambda f, t: norm(ring(hitpulse(N(t), 0, 0.0012), (f * np.array([1, 1.0016, 2.756, 5.4]), np.array([1, .8, .2, .06]), t * np.array([1, .95, .3, .12]))), 0)
    for t in np.arange(0.0, max(0.1, L - 2.6), 2.5): add(und, gong(B, 1.8), t, 0.20 if t == 0 else 0.07); add(und, gong(G * (2 ** (-1.4 / 12) if dying else 1), 2.0), t + 0.3125, 0.20 if t == 0 else 0.07)
    q = np.nonzero(e < 0.16)[0]; q = q[q < len(y) - N(1.2)]
    for i in np.sort(r.choice(q, min(len(q), int(9 + 3.2 * dur)), replace=False)): add(und, norm(ring(hitpulse(N(0.08), 0.001, 0.0002), bar(r.uniform(1300, 2300), r, 0.018, 5000)), 0), i / SR, r.uniform(0.06, 0.17))
    hum = sum(np.sin(phase(np.full(len(y), 100.0 * k))) * a for k, a in ((1, .8), (2, 1), (3, .5), (5, .3))) * (0.005 + 0.022 * e) * curve(L, (0, 0), (0.05, 1), (L - 1.4, 1), (L - 0.2, 0), (L, 0)); return limit(hp(tail(highshelf(y + w * gap * 0.66 + und * lv * 4.0 + hum, 6500, -3), -46, 0.5), 70, 2), -1.0)
def chime(r):
    """Two-tone vibraphone bar, falling a fourth, as every airport and factory has."""
    out = np.zeros(N(1.5))
    for f, t in ((783.99, 0.0), (587.33, 0.42)): add(out, modal(1.1, np.array([1, 1.002, 3.98, 9.6]) * f, [0.6, 0.4, 0.22, 0.06], [1.9, 1.7, 0.5, 0.12]), t)
    return out
def pa(x, d, r):
    x = comp(hp(x, 150), -24, 4, 0.004, 0.1); x = x / np.percentile(np.abs(x), 99.7); c = norm(chime(r), -5); dry = np.concatenate([c[:N(1.02)] * curve(1.02, (0, 1), (0.8, 1), (1.02, 0.25)), x, np.zeros(N(0.75))]); y = sat(dry, 1.3, 0.15); y = speaker(y, 340, 5000, ((880, 4, 2.2), (1750, 3, 1.6), (2900, 6, 1.2)))
    y = y + ring(y, bar(612, r, 0.12, 2500, ratios=DISC[:6])) * 0.025; out = y.copy()
    for t, g, f in ((0.047, 0.09, 3000), (0.118, 0.075, 2400), (0.203, 0.055, 1900), (0.33, 0.035, 1500)): add(out, lp(y, f), t, g)
    hum = bp(sine(100, len(y) / SR) + 0.5 * sine(300, len(y) / SR) + 0.4 * sine(700, len(y) / SR), 90, 2000) * 0.0011; out += hum * curve(len(y) / SR, (0, 0), (0.01, 1), (len(y) / SR - 0.4, 1), (len(y) / SR, 0)); return limit(hp(tail(out, -50), 60, 2), -1.0)
def office(x, d, r):
    """The PA's horns with a person leaning into them: no chime, one relay as the circuit opens, less nose and more chest, the next streets a moment behind."""
    x = comp(hp(x, 120), -26, 5, 0.003, 0.1); x = x / np.percentile(np.abs(x), 99.7); m = sat(np.concatenate([np.zeros(N(0.16)), x, np.zeros(N(1.1))]), 1.3, 0.12); m = speaker(m, 240, 6000, ((420, 2, 1.0), (880, 2.5, 2.0), (1750, 2.5, 1.5), (2900, 5, 1.2))); m = m + ring(m, bar(612, r, 0.10, 2500, ratios=DISC[:6])) * 0.018; L = len(m) / SR; pk = np.abs(m).max()
    y = horns_of(m, r, ((0.105, 0.085, 2600), (0.24, 0.07, 1900), (0.43, 0.05, 1400)), 0.075); add(y, lp(counter(r, 1200), 3600), 0.0, 0.22 * pk); add(y, lp(counter(r, 1100), 3000), L - 1.0, 0.16 * pk)
    hum = bp(sine(100, L) + 0.5 * sine(300, L) + 0.4 * sine(700, L), 90, 2000) * 0.0014 * curve(L, (0, 0), (0.02, 1), (L - 1.0, 1), (L - 0.95, 0), (L, 0)); return limit(hp(tail(y + hum, -48, 0.3), 70, 2), -1.0)
def coinbank(r, n=14):
    """Scrip tokens: a small thick brass disc each, struck on its edge by the next one."""
    f = r.uniform(3100, 5200, n); return [norm(ring(hitpulse(N(0.12), 0.0005, 0.00012), (np.array([1, 1.73, 2.33]) * k, np.array([1, 0.6, 0.4]), np.array([0.07, 0.045, 0.03]) * r.uniform(0.5, 1.3))), 0) + 0.35 * norm(modal(0.12, [k * 0.31], [1], [0.018], 0.5), 0) for k in f]
def office_boss(x, d, r, mode=''):
    """Inside the strongroom. Her voice keeps its middle clean; four metres of riveted plate ring a little with it, the room is short and hard, and the pay drum
    goes on counting. mode: 'die' runs voice and counter down together; 'empty' is the vault afterwards, with next to nothing left in it to count."""
    x = comp(hp(x, 100), -28, 6, 0.003, 0.09); x = x / np.percentile(np.abs(x), 99.7)
    if mode == 'die': n0 = len(x); u = np.arange(int(n0 * 1.4)) / n0; sp = 1 - 0.36 * np.clip((u - 0.45) / 0.75, 0, 1) ** 1.4; p = np.cumsum(sp); p = p[p < n0 - 2]; x = warp(x, p)
    n = len(x); dur = n / SR; e = smooth(np.minimum(follow(x, 0.008, 0.10) / np.percentile(np.abs(x), 97), 1), 0.02); clear = unit(peak(hp(x, 800, 2), 2800, 6, 0.8)); low = unit(lp(vocode(x, saw(98.0, dur) + 0.6 * saw(146.8, dur), 14, 80, 1100), 520, 3))
    y = unit(x) * 0.74 + clear * 0.80 + low * 0.34; y = sat(y * 0.36, 1.35, 0.06); y = speaker(y, 130, 8200, ((300, 2.5, 1.2), (1700, 1.5, 1.2))); pre, post = np.zeros(N(0.34)), np.zeros(N(2.0)); y = np.concatenate([pre, y, post]); e = np.concatenate([pre, e, post]); gap = 1 - 0.78 * e; L = len(y) / SR; lv = rms(y[N(0.34):N(0.34) + n])
    walls = (np.array([73, 118, 171, 236, 318, 437, 611, 842, 1190.]) * r.uniform(0.985, 1.015, 9), np.array([.8, 1, 1, .9, .8, .6, .5, .35, .25]), np.array([.9, .85, .8, .7, .6, .5, .4, .3, .2])); st = unit(ring(hp(y, 90), walls)) * lv; box = decay_ir(1.0, [(140, .8, .8), (450, .75, 1), (1500, .55, .9), (5000, .3, .5)], r, 1, 0.012, 0.004); w = 0.30 * st + 0.44 * unit(conv(hp(y, 150), box)[:len(y)]) * lv
    for k in range(1, 7): add(w, hp(lp(y, 5200 * 0.82 ** k), 220), 0.0256 * k, 0.16 * 0.74 ** k)  # the length of the vault, there and back
    cn = np.zeros(len(y)); bk = coinbank(r); t = 0.02; k = 0; end = L - 0.55
    while t < end and not (mode == 'empty' and k > 5):
        i = min(int(t * SR), len(e) - 1); slow = 1 + 17 * max(0, t / end - 0.35) ** 2 if mode == 'die' else 1; step = 0.40 + 0.7 * r.random() if mode == 'empty' else (0.082 if e[i] > 0.2 else 0.050) * slow * r.uniform(0.9, 1.1)
        add(cn, bk[int(r.integers(len(bk)))], t, (0.7 if k % 10 else 1.2) * r.uniform(0.6, 1))
        if k % 10 == 0 and mode != 'empty': add(cn, norm(lp(counter(r, 1500), 5000), 0), t, 1.0)
        t += step; k += 1
    cn = unit(cn) * lv * (0.15 + 0.12 * gap) if mode != 'empty' else norm(cn, 0) * lv * 0.7; motor = sum(np.sin(phase(np.full(len(y), 49.0 * j))) * a for j, a in ((1, .7), (2, 1), (3, .5), (6, .2))) * lv * (0.0 if mode == 'empty' else 0.05) * curve(L, (0, 0), (0.1, 1), (L - 1.2, 1 if mode != 'die' else 0.1), (L - 0.3, 0), (L, 0))
    return limit(hp(tail(highshelf(y + w * gap * 0.62 + cn + motor, 7000, -2), -46, 0.4), 55, 2), -1.0)

def tower_pa(x, d, r):
    """Head Office's own loudspeakers: a walnut cabinet over every door, properly maintained. Nearly the whole voice; the next gallery repeats it once."""
    x = comp(hp(x, 100), -26, 4, 0.004, 0.1); x = x / np.percentile(np.abs(x), 99.7); m = sat(np.concatenate([np.zeros(N(0.18)), x, np.zeros(N(1.1))]), 1.15, 0.06); m = speaker(m, 150, 7400, ((260, 2, 1.0), (1500, 1.5, 1.2), (3000, 3.5, 1.1))); L = len(m) / SR; pk = np.abs(m).max(); y = m.copy()
    for t, g, f in ((0.036, 0.10, 4800), (0.082, 0.085, 3600), (0.155, 0.06, 2800), (0.27, 0.04, 2200)): add(y, hp(lp(m, f), 260), t, g)
    ir = decay_ir(2.0, [(250, 1.4, .6), (800, 1.8, 1), (2500, 1.4, .8), (6500, .7, .4)], r, 1, 0.03, 0.03); y = y + 0.10 * unit(conv(hp(m, 260), ir)[:len(m)]) * rms(m); add(y, lp(counter(r, 1700), 5200), 0.0, 0.16 * pk); add(y, lp(counter(r, 1500), 4200), L - 1.0, 0.11 * pk)
    hum = (sine(100, L) + 0.4 * sine(200, L)) * 0.0008 * curve(L, (0, 0), (0.02, 1), (L - 1.0, 1), (L - 0.95, 0), (L, 0)); return limit(hp(tail(y + hum, -50, 0.3), 70, 2), -1.0)
def at_table(x, d, r, i):
    """No loudspeaker. She has been in this room the whole time. Carpet, leather, a little breath; and when she stops, she types what she has just said."""
    from sfx_office import key, carriage
    from sfx_chairman import chamber
    x = comp(hp(x, 80), -24, 2.5, 0.006, 0.12); x = peak(peak(x, 240, 1.5, 0.9), 3400, 2, 0.9); x = x / np.percentile(np.abs(x), 99.7) * 0.7; keys = 'minutes' in i or i.endswith('adjourned'); y = np.concatenate([np.zeros(N(0.05)), x, np.zeros(N(1.55 if keys else 0.7))]); pk = np.abs(y).max(); wet = conv(hp(y, 110), chamber(.9, 70))[:len(y)]; y = y + 0.17 * unit(wet) * rms(y)
    if keys:
        t = 0.05 + len(x) / SR + 0.16; k = np.zeros(len(y)); n = 7 if 'minutes' in i else 1
        for j in range(n): add(k, key(r, 1 if j % 4 else .8), t, r.uniform(.6, 1)); t += r.uniform(.085, .15)
        if n > 1: add(k, carriage(r), t + .02, .55)
        k = lp(hp(k, 160), 5200); w = conv(k, chamber(.9, 71))[:len(k)]; y = y + (k + 0.35 * w * np.abs(k).max() / np.abs(w).max()) * 0.13 * pk
    return limit(hp(tail(y, -52, 0.25), 60, 2), -1.0)

BELOW = {l['id'] for l in SCRIPT if l['id'].startswith('office_pit_')} - {'office_pit_order', 'office_pit_last'}
def tannoy(x, d, r):
    """One loudspeaker over the lamp-room door and another at every junction, on two miles of bell wire. A narrower road than the tower's and a duller one; salt answers at once, then the
    next junction does. She is a shade lower than she was upstairs, because there is nobody to be bright for."""
    x = rubber(x, -0.7, 1, True); x = comp(hp(x, 100), -26, 4.5, 0.004, 0.1); x = x / np.percentile(np.abs(x), 99.7); m = sat(np.concatenate([np.zeros(N(0.17)), x, np.zeros(N(1.2))]), 1.25, 0.10); m = speaker(m, 210, 5600, ((330, 2.5, 1.0), (1250, 2, 1.4), (2700, 5, 1.1))); m = m + ring(m, bar(486, r, 0.09, 2200, ratios=DISC[:6])) * 0.016; L = len(m) / SR; pk = np.abs(m).max(); y = m.copy()
    for t, g, f in ((0.011, 0.14, 3800), (0.023, 0.11, 3200), (0.127, 0.085, 2100), (0.262, 0.06, 1500), (0.41, 0.035, 1100)): add(y, hp(lp(m, f), 200), t, g)
    ir = decay_ir(1.7, [(150, 1.5, .7), (450, 1.4, 1), (1400, .8, .55), (4500, .3, .15)], r, 1, 0.02, 0.02); y = y + 0.09 * unit(conv(hp(m, 220), ir)[:len(m)]) * rms(m); add(y, lp(counter(r, 900), 3200), 0.0, 0.20 * pk); add(y, lp(counter(r, 820), 2600), L - 1.05, 0.14 * pk)
    hum = bp(sine(100, L) + 0.6 * sine(200, L) + 0.35 * sine(500, L) + 0.25 * white(L, r), 80, 1800) * 0.0014 * curve(L, (0, 0), (0.02, 1), (L - 1.05, 1), (L - 1.0, 0), (L, 0)); return limit(hp(tail(y + hum, -48, 0.3), 70, 2), -1.0)

# ── Number One ───────────────────────────────────────────────────────────────
STROKE, REST = 0.62, 1.30  # seconds between two strokes of a group, and from the last of one group to the first of the next: anybody can count them
def strokes(l, r):
    """When each stroke falls and how hard. Counted signals are as even as a machine can make them; `count: false` has lost the count, and treads on itself; `slow` is running down."""
    out, t = [], 0.0; g = l['bells']
    for k, n in enumerate(g):
        for j in range(n):
            last = k == len(g) - 1 and j == n - 1; out.append((t, (.42 if last else .9) if l.get('slow') else r.uniform(.62, 1) if l.get('count') is False else 1.0)); t += 2.7 if l.get('slow') else r.uniform(.17, .50) if l.get('count') is False else STROKE
        t += r.uniform(.45, .8) if l.get('count') is False else REST - STROKE if not l.get('slow') else 0.6
    return out
def signals(l, r):
    """The winding bell, heard in the room Number One is in. The strokes overlap as they do on iron: a new one takes over from the last without stopping it."""
    from sfx_pit import shaftbell, room_
    S = strokes(l, r); y = np.zeros(N(S[-1][0] + 5.0))
    for t, v in S: y *= 1 - 0.45 * np.clip((np.arange(len(y)) / SR - t) / 0.02, 0, 1); add(y, shaftbell(r, v, 4.4, 4.2 if len(S) > 1 else 5.5), t)
    w = conv(hp(y, 150), room_(2.4, 90))[:len(y)]; y = y + 0.16 * w * np.abs(y).max() / np.abs(w).max(); return limit(norm(hp(tail(y, -40, 0.9), 90, 2), 1.0), -1.0)

# ── The Chairman ─────────────────────────────────────────────────────────────
TURN = 60 / 160  # a cylinder goes round 160 times a minute
def wax(dur, r):
    """The groove with nobody in it: a soft roar, a scratch that comes round, dust that does not."""
    n = N(dur); t = np.arange(n) / SR; h = bp(pink(dur, r), 380, 5200) * (0.85 + 0.15 * np.sin(2 * np.pi * t / TURN)); x = unit(h) * 0.019; at = r.uniform(0, TURN)
    while at < dur - 0.02: add(x, bp(hitpulse(N(0.012), 0.001, 0.0005, 1), 700, 4200) * 0.8, at, r.uniform(.7, 1.1)); at += TURN
    x[scatter(dur, 7, r).astype(int) % n] += r.normal(0, 0.08); return lp(x, 5600)
def groove(text, d):
    """One sentence, cut into wax: always the same for the same words, whatever stands round it."""
    r = rng('cylinder', text, d['speed']); x = pauses(speak(text, {'bm_lewis': 0.55, 'bm_fable': 0.45}, d['speed'], 'en-gb'), 0.16, 0.24); x = aged(x, r); x = comp(hp(x, 110), -28, 5, 0.003, 0.10); x = x / np.percentile(np.abs(x), 99.7); n = len(x); t = np.arange(n) / SR
    sp = 1 + 0.0075 * np.sin(2 * np.pi * t / TURN / 2 + r.uniform(0, 6)) + 0.0035 * np.sin(2 * np.pi * t / TURN + r.uniform(0, 6)) + 0.0016 * np.sin(2 * np.pi * 9.1 * t); x = warp(x, np.minimum(np.cumsum(sp), n - 2)); m = sat(x * 0.9, 1.5, 0.12); m = speaker(m, 260, 4100, ((430, 2.5, 1.2), (1150, 3, 1.4), (2300, 5, 1.2), (3400, 4, 1.4)))
    m = 0.74 * unit(m) + 0.42 * unit(peak(bp(x, 900, 6000), 2700, 5, 0.8)); return fades(m * 0.17, 0.004, 0.03)
def aged(x, r):
    """Forty more years: the pitch a little higher and never quite steady, more air round it, less melody."""
    import warnings; warnings.simplefilter('ignore'); import pyworld as pw
    x = A(x); f, t = pw.harvest(x, SR, f0_floor=60, f0_ceil=320); f = pw.stonemask(x, f, t, SR); sp, ap = pw.cheaptrick(x, f, t, SR), pw.d4c(x, f, t, SR); v = f > 0
    if v.sum() > 5: m = np.median(np.log(f[v])); k = np.arange(len(f)) * 0.005; w = 0.022 * np.sin(2 * np.pi * 5.1 * k + r.uniform(0, 6)) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.7 * k)) + r.normal(0, 0.006, len(f)); f[v] = np.exp(m + (np.log(f[v]) - m) * 0.72 + w[v]) * 2 ** (1.1 / 12)
    return fit(pw.synthesize(f, sp, np.clip(ap ** 0.86, 0, 1), SR), len(x))
def chairman(text, d, r, dying=False):
    """The machine starts, says it, stops. Between sentences the cylinder turns; before one that he has already said, the needle has jumped a groove."""
    import re
    S = [t.strip() for t in re.findall(r'[^.!?]+[.!?]', text)]; said = set(); out = [wax(0.34, r)]
    for j, t in enumerate(S):
        if t in said and S[j - 1] != 'Order.': g = wax(0.16, rng('jump')); add(g, bp(hitpulse(N(0.05), 0, 0.0008, 1), 300, 3200) * 2.4 + thump(0.05, 150, 90, 0.008, 0.012) * 0.12, 0.05); out.append(g)
        x = groove(t, d); out += [x + wax(len(x) / SR, rng('wax', t))[:len(x)]]; said.add(t); out += [wax(r.uniform(*d['gap']), r)] if j < len(S) - 1 else [wax(0.42, r)]
    y = np.concatenate(out); L = len(y) / SR; spin = np.interp(np.arange(len(y)) / SR, (0, 0.16), (0.45, 1))
    if dying:  # the spring is nearly out: from the second word on every turn takes longer, and it stops in the middle of one
        u = np.arange(int(len(y) * 2.2)) / len(y); sp = np.interp(u, (0, 0.05, 0.22, 0.60, 1.0, 1.5), (0.5, 1, 1, 0.80, 0.52, 0.22)); p = np.cumsum(sp); p = p[p < len(y) - 2]; y = warp(y, p); L = len(y) / SR; y = y * curve(L, (0, 0), (0.02, 1), (L - 0.35, 1), (L, 0))
    else: y = warp(y, np.minimum(np.cumsum(spin), len(y) - 2)) * curve(L, (0, 0), (0.05, 1), (L - 0.12, 1), (L, 0))
    y = np.concatenate([np.zeros(N(0.06)), y, np.zeros(N(1.0))]); add(y, clack(r, 1400, .05, .0005, 230, 1, .15, .16, 3), 0.0, 0.11); add(y, clack(r, 900, .07, .0008, 170, 1.2, .1, .2, 3), 0.06 + L, 0.13)
    w = np.zeros(len(y)); [add(w, lp(y, f), t, g) for t, g, f in ((0.041, 0.11, 2600), (0.083, 0.08, 1900), (0.15, 0.05, 1300))]; return limit(norm(hp(tail(y + w, -48, 0.3), 90, 2), -1.2), -1.0)

# ── Part seven ───────────────────────────────────────────────────────────────
HAIL = [l['id'] for l in SCRIPT if l['speaker'] == 'WRITER']; HAIL = set(HAIL[:HAIL.index('writer_boss_1')]) if 'writer_boss_1' in HAIL else set()
def lark_deck(x, d, r):
    """No radio. She is standing three metres away with her back half turned, and there is a wind, so she speaks up: no bass from a near microphone, a push in the middle, and the two plates beside her. The wind itself is the
    runtime's. Padded exactly like `lark`, so that both takes are one length and the mission need not know which was heard."""
    u = 0.35 + 0.65 * d['u']; x = comp(hp(x, 120), -24, 4, 0.004, 0.09); x = rubber(x, 0.55 * u, 1, True); x = highshelf(peak(peak(lowshelf(x, 240, -3.5), 1500, 2.5, 0.8), 3000, 3.5, 0.9), 7500, 1.5); x = x / np.percentile(np.abs(x), 99.7); x = sat(x, 1.15 + 0.35 * u, 0.05)
    n = N(0.13) + len(x) + N(0.2); y = np.zeros(n); add(y, unit(x) * 0.17, 0.13); w = y.copy(); [add(w, hp(lp(y, f), 300), t, g) for t, g, f in ((0.0051, 0.16, 5200), (0.0093, 0.12, 4200), (0.0172, 0.07, 3000))]; return limit(fades(hp(w, 90, 2), 0.01, 0.05), -1.0)
def velvet(text, d, r):
    """Him before any loudspeaker: two pleasant men in one, a little larger than either, and less melody than people have who are not reading it for the four hundredth time."""
    x = speak(text, {'am_michael': 0.6, 'am_echo': 0.4}, d['speed'] * 1.03, 'en-gb'); x = exact(rate(x, 2 ** (-0.55 / 12)), 0.80); return lp(hp(x, 60), 11000)
def loudhailer(x, d, r):
    """Let down from the ship on a cable, and polished. The voice is close to the microphone and the horn is a long way from the town, and one hears both: all the softness, no distance in it, and then the distance. The wind takes
    a little of it away and brings it back."""
    x = comp(hp(x, 90), -28, 4, 0.006, 0.14); x = x / np.percentile(np.abs(x), 99.7); n = N(0.20) + len(x) + N(1.6); m = np.zeros(n); add(m, x, 0.20); m = sat(m, 1.2, 0.08); m = speaker(m, 190, 5400, ((300, 3, 0.9), (1050, 2, 1.4), (2500, 5, 1.1), (3800, 3, 1.5))); m = m + ring(m, bar(392, r, 0.10, 2200, ratios=DISC[:6])) * 0.014; L = n / SR; pk = np.abs(m).max()
    m = m * (1 + 0.13 * smooth(wander(L, 1.3, r), 0.05)); y = m.copy()
    for t, g, f in ((0.21, 0.10, 2300), (0.47, 0.075, 1500), (0.83, 0.05, 1000), (1.21, 0.03, 700)): add(y, hp(lp(m, f), 170), t, g)
    ir = decay_ir(2.2, [(160, 1.6, .7), (480, 1.8, 1), (1500, 1.0, .5), (4500, .4, .15)], r, 1, 0.09, 0.09); y = y + 0.075 * unit(conv(hp(m, 180), ir)[:n]) * rms(m); add(y, lp(counter(r, 1000), 3400), 0.0, 0.13 * pk); add(y, lp(counter(r, 900), 2600), L - 1.4, 0.09 * pk)
    hum = bp(sine(100, L) + 0.4 * sine(200, L) + 0.35 * white(L, r), 90, 2600) * 0.0011 * curve(L, (0, 0), (0.02, 1), (L - 1.4, 1), (L - 1.35, 0), (L, 0)); return limit(hp(tail(y + hum, -48, 0.4), 80, 2), -1.0)
def lantern(x, d, r, dying=False):
    """He is in there. A room of ground glass two metres across, so everything comes back at once and bright; no loudspeaker, hardly any air. Under him the steel he hangs from takes its load, slowly, and he waits for it: it is
    loudest where he pauses. dying: the creak runs down with the beam and stops first."""
    from sfx_writer import knife, rod
    x = comp(hp(x, 65), -26, 3.5, 0.006, 0.13); x = highshelf(peak(lowshelf(x, 170, 3), 2900, 3, 0.8), 7000, 1.5); x = x / np.percentile(np.abs(x), 99.7); pre, post = 0.42, 2.1; n = N(pre) + len(x) + N(post); y = np.zeros(n); add(y, sat(x * 0.55, 1.2, 0.04), pre); L = n / SR; lv = rms(y[N(pre):N(pre) + len(x)])
    e = smooth(np.minimum(follow(y, 0.008, 0.14) / np.percentile(np.abs(y), 97), 1), 0.03); gap = 1 - 0.80 * e; e0 = taps(0.09, [(t, g, f, 0) for t, g, f in ((0.0047, .55, 9000), (0.0071, .45, 8500), (0.0113, .4, 8000), (0.0158, .3, 7000), (0.0231, .22, 6500), (0.0342, .13, 5500))], 1); gl = (np.array([834, 1244, 1251, 1865, 2489, 3322.]), np.array([.7, 1, .8, .6, .45, .3]), np.array([.34, .4, .38, .3, .22, .16]))
    w = 0.30 * unit(conv(hp(y, 200), e0)[:n]) * lv + 0.10 * unit(ring(hp(y, 500), gl)) * lv; und = np.zeros(n); t, k = 0.0, 0
    while t < L - 0.6:
        slow = 1 + 1.6 * t / L if dying else 1; D_ = min(r.uniform(2.0, 2.8) * slow ** 0.5, L - t); add(und, knife(r, D_, 5.5 / slow, 8.5 / slow, (61, 56)[k % 2]), t, (0.9, 0.7)[k % 2] / slow); add(und, rod(r, (104, 92.5)[k % 2], 1.6, 1.4, .004), t + 0.7 * D_, 0.35 / slow); t += D_ * r.uniform(1.05, 1.35); k += 1
        if dying and t > 0.72 * L: break
    und = lp(und, 2600); lamp = (sine(100, L) + 0.5 * sine(200, L)) * 0.0022 * curve(L, (0, 0), (0.05, 1), (L - 1.3, 1), (L - (0.2 if not dying else 1.2), 0), (L, 0))
    return limit(hp(tail(y + w * (0.6 + 0.4 * gap) + und / max(np.abs(und).max(), 1e-9) * lv * 1.15 * gap + lamp, -46, 0.5), 50, 2), -1.0)
def trunk(x, d, r, i):
    """The secretary, put through from the tower to the set in the skiff: a good microphone on a long line. Wider than Lark's radio and without its spit; the room she sits in is still round her. Where she quotes the policy she turns the page first."""
    from sfx_office import leaves
    from sfx_chairman import chamber
    x = comp(hp(x, 90), -25, 4, 0.004, 0.1); x = x / np.percentile(np.abs(x), 99.7); page = i in ('office_stern', 'office_keel', 'office_writer_3', 'office_cut_2', 'office_receiver_3', 'office_frost_2', 'office_trustee_3', 'office_charge_3', 'office_earth', 'office_close', 'office_chapter', 'office_crown_3', 'office_disclaim', 'office_buoy', 'office_after', 'office_tier', 'office_lift_3'); pre = 0.62 if page else 0.16; n = N(pre) + len(x) + N(0.75); y = np.zeros(n); add(y, x, pre)
    if page: q = leaves(r, 0.55, np.sin(np.pi * T(0.55) / 0.55), 26); add(y, q / np.abs(q).max(), 0.10, 0.20)
    y = y + 0.11 * unit(conv(hp(y, 150), chamber(.9, 71))[:n]) * rms(y); y = sat(y, 1.15, 0.06); y = speaker(y, 230, 5000, ((420, 1.5, 1.0), (1700, 1.5, 1.2), (3000, 4, 1.1))); L = n / SR; pk = np.abs(y).max(); add(y, lp(counter(r, 1500), 4200), 0.0, 0.13 * pk); add(y, lp(counter(r, 1300), 3600), L - 0.62, 0.10 * pk)
    line = bp(white(L, r), 400, 3600) * 0.0028 + (sine(50, L) * 0.4 + sine(150, L)) * 0.0006; return limit(hp(tail(y + line * curve(L, (0, 0), (0.02, 1), (L - 0.62, 1), (L - 0.6, 0), (L, 0)), -50, 0.2), 90, 2), -1.0)
def signing(r):
    """A steel nib, a name, and the stop after it."""
    x = np.zeros(N(1.7)); t = 0.05
    for L in (.16, .10, .22, .09, .13, .26, .12, .19): add(x, scrape(r, L, 1900, 7500, None, 90), t, r.uniform(.5, 1)); t += L + r.uniform(.01, .05)
    add(x, clack(r, 2600, .012, .0003, 420, .6, .2, .05, 2), t + .05, .8); return x

# ── Part eight ───────────────────────────────────────────────────────────────
FAR = [l['id'] for l in SCRIPT if l['speaker'] == 'RECEIVER']; FAR = set(FAR[:FAR.index('receiver_boss_1')]) if 'receiver_boss_1' in FAR else set()
def clerk(text, d, r):
    """Sentence by sentence, evenly, and with hardly a melody: whoever reads four hundred lots before luncheon does not sing them."""
    return exact(sentences(text, {'bm_daniel': 0.5, 'am_liam': 0.5}, d['speed'], d['gap'], r), 0.42, -0.8)
def lapping(L, r, lo=130, hi=1500):
    """Still water against stone: a slap now and then, and the suck after it."""
    y = np.zeros(N(L)); t = r.uniform(0, 0.4)
    while t < L - 0.7: d = r.uniform(0.28, 0.6); e = np.sin(np.pi * (T(d) / d) ** 0.6) ** 2; add(y, svf(pink(d, r), lo * 1.6 + (hi - lo) * 0.5 * e, 1.6, 'bp') * e, t, r.uniform(0.4, 1)); t += r.uniform(0.35, 1.0)
    return unit(y)
def ticket(r, n=7, rate=24.0):
    """The printer: a row of pins, and the paper moved on by one line."""
    y = np.zeros(N(n / rate + 0.12)); [add(y, clack(r, 2300 * r.uniform(0.94, 1.06), 0.010, 0.00022, 430, 0.5, 0.25, 0.035, 2), k / rate, r.uniform(0.6, 1)) for k in range(n)]; add(y, clack(r, 940, 0.02, 0.0005, 240, 1, 0.1, 0.06, 3), n / rate + 0.015, 1.0); return y / np.abs(y).max()
def harbour(x, d, r):
    """A tannoy on an iron post at the bottom of nine locks. The horn is hard and narrow; the basin under it gives the words back at once, a little out of tune with themselves because the surface moves; then the far quay does; then
    the flight, a step at a time, on the way up to whoever is listening."""
    x = comp(hp(x, 110), -27, 5, 0.003, 0.09); x = x / np.percentile(np.abs(x), 99.7); pre, post = 0.24, 1.9; n = N(pre) + len(x) + N(post); m = np.zeros(n); add(m, x, pre); m = sat(m, 1.35, 0.10); m = speaker(m, 280, 5200, ((640, 2.5, 1.4), (1500, 3, 1.4), (2700, 5, 1.2))); m = m + 0.022 * ring(m, bar(558, r, 0.11, 2400, ratios=DISC[:6])); L = n / SR; pk = np.abs(m).max(); lv = rms(m[N(pre):N(pre) + len(x)])
    p = np.arange(n) - SR * (0.0062 + 0.0011 * np.sin(2 * np.pi * 0.43 * np.arange(n) / SR) + 0.0006 * wander(L, 1.7, r)); y = m + 0.17 * lp(warp(m, np.maximum(p, 0)), 3000)
    for t, g, f in ((0.135, 0.095, 2700), (0.29, 0.075, 2000), (0.52, 0.055, 1500), (0.81, 0.04, 1100), (1.15, 0.025, 800)): add(y, hp(lp(m, f), 260), t, g)
    ir = decay_ir(2.0, [(200, 1.5, .5), (600, 1.7, 1), (1800, 1.1, .7), (5000, .4, .2)], r, 1, 0.08, 0.06); y = y + 0.065 * unit(conv(hp(m, 260), ir)[:n]) * lv; add(y, lp(counter(r, 760), 3000), 0.0, 0.20 * pk); add(y, lp(counter(r, 700), 2400), L - 1.65, 0.13 * pk)
    e = smooth(np.minimum(follow(m, 0.01, 0.15) / np.percentile(np.abs(m), 97), 1), 0.03); hum = (sine(100, L) + 0.4 * sine(300, L)) * 0.0011; bed = (lapping(L, r) * 0.085 * lv * (1 - 0.65 * e) + hum) * curve(L, (0, 0), (0.06, 1), (L - 1.6, 1), (L - 0.2, 0), (L, 0)); return limit(hp(tail(y + bed, -48, 0.4), 80, 2), -1.0)
def wheelhouse(x, d, r, dying=False):
    """He is behind that glass, three metres up. No loudspeaker: a small iron cabin with a wooden floor, the hull under it, and the printer, which has the next lot out before he has finished with this one and is quiet only while he speaks.
    dying: he says it twice. The third time it is only the printer, and that stops as well."""
    x = comp(hp(x, 85), -27, 5, 0.003, 0.09); x = highshelf(peak(peak(x, 210, 1.5, 0.9), 2800, 4, 0.8), 7500, -1.5); x = x / np.percentile(np.abs(x), 99.7); pre, post = 0.42, 3.4 if dying else 1.5; n = N(pre) + len(x) + N(post); y = np.zeros(n); add(y, sat(x * 0.6, 1.3, 0.05), pre); L = n / SR; lv = rms(x) * 0.6
    box = decay_ir(0.7, [(150, .35, .7), (450, .45, 1), (1500, .35, .8), (5000, .18, .4)], r, 1, 0.006, 0.003); walls = (np.array([94, 141, 208, 322, 487, 731.]), np.array([.7, 1, .9, .7, .5, .35]), np.array([.7, .65, .5, .4, .3, .2])); w = 0.24 * unit(conv(hp(y, 140), box)[:n]) * lv + 0.13 * unit(ring(hp(y, 80), walls)) * lv
    for t, g, f in ((0.118, 0.06, 2600), (0.26, 0.04, 1700)): add(w, hp(lp(y, f), 240), t, g)
    e = smooth(np.minimum(follow(y, 0.006, 0.10) / np.percentile(np.abs(y[N(pre):N(pre) + len(x)]), 97), 1), 0.02); pr = np.zeros(n); t = 0.02
    while t < L - (0.5 if not dying else 0.9):
        i = min(n - 1, N(t)); late = dying and t > pre + len(x) / SR; quiet = e[min(n - 1, i + N(0.05))] < 0.12
        if not quiet: t += 0.03; continue
        k = max(0.0, (t - pre - len(x) / SR) / post) if late else 0; q = ticket(r, int(r.integers(5, 10)), 24.0 / (1 + 5 * k)); add(pr, q, t, 1.0 if quiet else 0.2); t += len(q) / SR + r.uniform(0.01, 0.05) + 0.25 * k
    pr = lp(hp(pr, 260), 6500); pr = pr * lv * 1.9 * (1 - 0.88 * e); hull = (sum(np.sin(phase(np.full(n, 50.0 * k))) * a for k, a in ((1, .7), (2, 1), (3, .4))) * 0.045 * lv + lapping(L, r, 90, 700) * 0.07 * lv * (1 - 0.5 * e)) * curve(L, (0, 0), (0.08, 1), (L - 0.9, 1), (L, 0)); return limit(hp(tail(y + w * (1 - 0.35 * e) + pr + hull, -46, 0.3), 65, 2), -1.0)
CUTLINE = {'office_cut', 'office_cut_2', 'office_wharf', 'office_flight', 'office_dock', 'office_basin', 'office_receiver_3'}

# ── Part nine ────────────────────────────────────────────────────────────────
MOLE = [l['id'] for l in SCRIPT if l['speaker'] == 'TRUSTEE']; MOLE = set(MOLE[:MOLE.index('trustee_boss_1')]) if 'trustee_boss_1' in MOLE else set()
FROSTLINE = {'office_frost', 'office_frost_2', 'office_mole', 'office_tankroom', 'office_store', 'office_plant', 'office_trustee_3'}
def solicitor(text, d, r):
    """Him in his own office: a big soft old man, the end of every sentence set down like a cup. Some of his melody is left, because he is being kind, but it always comes back to where it was; a breath more air in it than there was forty years ago."""
    import warnings; warnings.simplefilter('ignore'); import pyworld as pw
    x = sentences(text, {'bm_lewis': 0.45, 'am_santa': 0.35, 'bm_george': 0.20}, d['speed'], d['gap'], r); x = A(x); f, t = pw.harvest(x, SR, f0_floor=55, f0_ceil=300); f = pw.stonemask(x, f, t, SR); sp, ap = pw.cheaptrick(x, f, t, SR), pw.d4c(x, f, t, SR); v = f > 0
    m = np.median(np.log(f[v])); k = np.arange(len(f)) * 0.005; w = 0.010 * np.sin(2 * np.pi * 4.6 * k) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.5 * k)); f[v] = np.exp(m + (np.log(f[v]) - m) * 0.62 + w[v]) * 2 ** (-1.2 / 12); return fit(pw.synthesize(f, sp, np.clip(ap ** 0.93, 0, 1), SR), len(x))
def works_horn(x, d, r):
    """The works tannoy at the end of a mile of frozen mole. The horn is small and there is ice in its throat: nothing under 400, two hard whistling peaks, and a sliver somewhere that buzzes on the loud vowels. Then the sea answers,
    and as it is ice it answers with the treble first, each time a falling chirp with a voice in it."""
    from sfx_works import pew
    x = comp(hp(x, 120), -28, 5, 0.004, 0.10); x = highshelf(peak(x, 2400, 4, 0.7), 4500, 5); x = x / np.percentile(np.abs(x), 99.7); pre, post = 0.24, 2.3; n = N(pre) + len(x) + N(post); m = np.zeros(n); add(m, x, pre); m = sat(m, 1.3, 0.10); m = speaker(m, 390, 5600, ((820, 2, 1.6), (1720, 4, 2.2), (2950, 6, 1.8), (4300, 4, 2.4))); L = n / SR
    e = np.clip(follow(m, 0.002, 0.02) / np.percentile(np.abs(m), 98) - 0.45, 0, 1); buzz = bp(np.abs(m) * np.sign(np.sin(phase(np.full(n, 1183.0)))), 2600, 6200) * e; m = m + 0.10 * unit(buzz) * rms(m) + 0.030 * ring(m, bar(1310, r, 0.16, 5200, ratios=DISC[:6])); pk = np.abs(m).max(); lv = rms(m[N(pre):N(pre) + len(x)]); y = m.copy()
    for t, g, f in ((0.046, 0.12, 4200), (0.118, 0.07, 3200)): add(y, hp(lp(m, f), 450), t, g)
    y = y + 0.13 * unit(conv(hp(m, 420), pew(1.5, 0.30, 1400, 500, 6000))[:n]) * lv + 0.07 * unit(conv(hp(m, 420), pew(1.9, 0.72, 1300, 420, 3800))[:n]) * lv; add(y, lp(counter(r, 1300), 4600), 0.0, 0.18 * pk); add(y, lp(counter(r, 1150), 3600), L - 2.0, 0.12 * pk)
    tick = np.zeros(n); [add(tick, modal(0.05, [q, q * 1.61], [1, 0.4], [0.012, 0.006]), t, r.uniform(0.3, 1)) for t in np.sort(r.uniform(0.05, L - 1.0, int(5 * L))) for q in (r.uniform(2600, 5200),)]
    bed = (bp(sine(100, L) + 0.5 * sine(300, L) + 0.35 * white(L, r), 280, 4200) * 0.0016 + tick * 0.045 * lv) * curve(L, (0, 0), (0.02, 1), (L - 2.0, 1), (L - 1.9, 0), (L, 0)); return limit(hp(tail(y + bed, -48, 0.4), 160, 2), -1.0)
def presshead(x, d, r, dying=False):
    """He is under that lamp, in a brass collar with a screw as thick as an arm above it. Near, warm at last, with hoar on everything round him: short, bright, hard reflections and a tank behind that hums back the vowels. The screw takes a
    quarter of a turn whenever he stops. dying: it does not turn again; it drips."""
    from sfx_trustee import screw
    x = comp(hp(x, 70), -27, 4, 0.004, 0.11); x = highshelf(peak(peak(x, 190, 2, 0.9), 2900, 4.5, 0.8), 7000, 1); x = x / np.percentile(np.abs(x), 99.7); pre, post = 0.50, 2.4 if dying else 1.6; n = N(pre) + len(x) + N(post); y = np.zeros(n); add(y, sat(x * 0.6, 1.25, 0.05), pre); L = n / SR; lv = rms(y[N(pre):N(pre) + len(x)])
    e = smooth(np.minimum(follow(y, 0.006, 0.12) / np.percentile(np.abs(y[N(pre):N(pre) + len(x)]), 97), 1), 0.02); e0 = taps(0.07, [(t, g, f, 0) for t, g, f in ((0.0039, .5, 9500), (0.0068, .42, 9000), (0.0102, .34, 8000), (0.0177, .26, 7500), (0.0290, .18, 6500))], 1); tank = (np.array([87, 131, 196, 294, 441, 659, 988.]), np.array([.7, 1, .9, .7, .5, .35, .25]), np.array([1.2, 1.1, .9, .7, .5, .35, .25]))
    w = 0.24 * unit(conv(hp(y, 220), e0)[:n]) * lv + 0.15 * unit(ring(hp(y, 80), tank)) * lv + 0.08 * unit(conv(hp(y, 300), pew_(r))[:n]) * lv; add(w, hp(lp(y, 2400), 240), 0.19, 0.06); und = np.zeros(n); t = 0.0
    while t < L - (0.7 if not dying else post + 0.2):
        if e[min(n - 1, N(t + 0.12))] > 0.14: t += 0.05; continue
        q = screw(r, r.uniform(0.5, 0.8), v=1); add(und, q, t, r.uniform(0.7, 1)); t += len(q) / SR + r.uniform(0.05, 0.25)
    if dying: [add(und, norm(modal(0.1, [f, f * 1.5], [1, 0.3], [0.03, 0.015], drop=-0.3, dropt=0.03), 0), t, 0.35) for t, f in ((L - 2.1, 1240), (L - 1.62, 1050), (L - 1.2, 1390), (L - 0.85, 1130), (L - 0.55, 980))]
    und = lp(und, 5200); und = und / max(np.abs(und).max(), 1e-9) * lv * 1.6 * (1 - 0.9 * e); hum = sum(np.sin(phase(np.full(n, 50.0 * k))) * a for k, a in ((1, .5), (2, 1), (3, .5), (4, .2))) * 0.035 * lv * curve(L, (0, 0), (0.08, 1), (L - 0.9, 1), (L, 0)); return limit(hp(tail(y + w * (1 - 0.3 * e) + und + (0 if dying else 1) * hum, -46, 0.4), 60, 2), -1.0)
def pew_(r):
    from sfx_works import pew
    return pew(0.8, 0.09, 1500, 600, 7000)
def stood(r):
    """A chair that has been sat in since yesterday morning goes back on a carpet, and a knee."""
    from sfx_office import key
    from sfx_town import creak
    x = np.zeros(N(1.3)); add(x, creak(r, 0.55, 26, 12, 270, 8, 0.07), 0.05, 0.6); add(x, lp(scrape(r, 0.42, 200, 1500, None, 18), 1700), 0.40, 0.6); add(x, thump(0.2, 130, 70, 0.012, 0.03), 0.84, 0.5); return x / np.abs(x).max()

# ── Part ten ─────────────────────────────────────────────────────────────────
BELLS = [l['id'] for l in SCRIPT if l['speaker'] == 'CHARGE']; BELLS = set(BELLS[:BELLS.index('charge_boss_1')]) if 'charge_boss_1' in BELLS else set()
STATIONLINE = {'office_pans', 'office_cellhouse', 'office_yard', 'office_tunnel', 'office_charge_3', 'office_earth'}
def teller(text, d, r):
    """The voice itself. Two pleasant people in one, a tone lower than she would be and a good deal higher than he: nobody one could describe afterwards. The melody is that of somebody smiling, and it is the same smile every time."""
    import warnings; warnings.simplefilter('ignore'); import pyworld as pw
    x = A(sentences(text, {'af_bella': 0.60, 'am_michael': 0.40}, d['speed'], d['gap'], r)); f, t = pw.harvest(x, SR, f0_floor=65, f0_ceil=360); f = pw.stonemask(x, f, t, SR); sp, ap = pw.cheaptrick(x, f, t, SR), pw.d4c(x, f, t, SR); v = f > 0
    m = np.median(np.log(f[v])); f[v] = np.exp(m + np.clip((np.log(f[v]) - m) * 0.80, -0.45, 0.45)) * 2 ** (-0.6 / 12); return fit(pw.synthesize(f, sp, np.clip(ap ** 1.05, 0, 1), SR), len(x))
def sibilants(x):
    """How much of an s there is, 0..1, over time."""
    e = follow(hp(x, 4600, 4), 0.002, 0.018); w = follow(x, 0.004, 0.05); return np.clip(e / np.percentile(e, 97.5) - 0.30, 0, 1) * np.clip(e / np.maximum(w, 1e-6) * 3, 0, 1)
def crackled(x, r, n, at):
    """Current looks for a way out, and an s is one."""
    s = np.zeros(n); add(s, sibilants(x), at); c = np.zeros(n); ev = scatter(n / SR, 60 + 900 * s, r).astype(int); ev = ev[ev < n]; c[ev] = r.normal(0, 1, len(ev)) * (0.04 + s[ev]); return bp(c, 1400, 6500)
def linehum(L, r, v=1.0): return sum(np.sin(phase(np.full(N(L), 50.0 * k)) + r.uniform(0, 6)) * a for k, a in ((1, .5), (2, 1), (3, .55), (4, .2), (5, .3), (6, .25), (7, .22), (9, .12), (11, .10), (13, .06))) * (1 + .05 * wander(L, 3, r)) * v
def switchboard(x, d, r):
    """Out of a pair of telephone bells on a brick wall. They were made to ring, so they do: every loud vowel leaves a little of itself in the gongs. A carbon microphone sixty years old at the other end, and the mains on the line. It opens with
    half a ring and closes with a key going back up."""
    from sfx_station import tink
    y0 = x; x = comp(hp(x, 110), -27, 4.5, 0.004, 0.10); x = x / np.percentile(np.abs(x), 99.7); pre, post = 0.62, 1.25; n = N(pre) + len(x) + N(post); m = np.zeros(n); add(m, x, pre); m = sat(m, 1.35, 0.16); m = speaker(m, 310, 4300, ((560, 2.5, 1.2), (1250, 2, 1.5), (2350, 5, 1.1), (3300, 3, 1.8))); L = n / SR; lv = rms(m[N(pre):N(pre) + len(x)]); pk = np.abs(m).max()
    f = np.array([1046, 1049, 1318, 1322, 2790, 3510.]); g = (f, np.array([1, .9, .8, .7, .45, .3]), np.array([.30, .28, .26, .24, .10, .07])); y = m + 0.13 * unit(ring(hp(m, 700), g)) * lv
    for t, a, fc in ((0.013, 0.16, 3600), (0.029, 0.12, 3000), (0.061, 0.08, 2400)): add(y, hp(lp(m, fc), 350), t, a)
    cr = crackled(y0, r, n, pre); y = y + cr / max(np.abs(cr).max(), 1e-9) * 0.24 * pk; add(y, tink(r, .8), 0.02, 0.24 * pk); add(y, tink(r, .5, 1.26), 0.10, 0.14 * pk); add(y, lp(counter(r, 1500), 4200), L - 1.05, 0.18 * pk)
    gate = curve(L, (0, 0), (0.16, 0), (0.20, 1), (L - 1.04, 1), (L - 1.00, 0), (L, 0)); hum = sat(linehum(L, r) * 0.5, 2.2); hum = bp(hum, 90, 2600); y = y + (hum / rms(hum) * 0.075 * lv + bp(white(L, r), 500, 3800) * 0.018 * lv) * gate; return limit(hp(tail(y, -48, 0.3), 90, 2), -1.0)
def jars(x, d, r, dying=False):
    """It is right here. No telephone any more: the voice is in the glass, two hundred jars with two fingers of air in each, which give back the vowels a shade too long and a shade too sweet; under it a hundred cycles, and a needle that ticks against
    its scale twice a second and holds still for a word. dying: half way through, the hundred cycles are not there, and nothing answers it any more."""
    y0 = x; x = comp(hp(x, 65), -26, 3.5, 0.005, 0.12); x = highshelf(peak(peak(x, 210, 2, 0.9), 3000, 4, 0.8), 7000, 1.5); x = x / np.percentile(np.abs(x), 99.7); pre, post = 0.55, 2.0 if dying else 1.3; n = N(pre) + len(x) + N(post); y = np.zeros(n); add(y, sat(x * 0.6, 1.2, 0.05), pre); L = n / SR; lv = rms(y[N(pre):N(pre) + len(x)])
    e = smooth(np.minimum(follow(y, 0.006, 0.12) / np.percentile(np.abs(y[N(pre):N(pre) + len(x)]), 97), 1), 0.02); f = 610 * np.cumprod(np.concatenate([[1], r.uniform(1.09, 1.21, 13)])); gl = (np.repeat(f, 2) * np.tile([1, 1.004], 14), np.repeat(np.linspace(1, .3, 14), 2), np.repeat(np.linspace(.34, .10, 14), 2)); e0 = taps(0.08, [(t, g, fc, 0) for t, g, fc in ((0.0052, .5, 9000), (0.0087, .42, 8500), (0.0139, .33, 7500), (0.0214, .25, 7000), (0.0367, .16, 6000))], 1)
    life = curve(L, (0, 1), (L, 1)) if not dying else curve(L, (0, 1), (pre + 0.40 * len(x) / SR, 1), (pre + 0.40 * len(x) / SR + 0.55, 0), (L, 0)); w = (0.22 * unit(conv(hp(y, 220), e0)[:n]) + 0.17 * unit(ring(hp(y, 300), gl))) * lv; cr = crackled(y0, r, n, pre); w = w + cr / max(np.abs(cr).max(), 1e-9) * 0.13 * np.abs(y).max()
    tk = np.zeros(n); t, k = 0.12, 0
    while t < L - 0.25:
        if e[min(n - 1, N(t + 0.02))] < 0.30: add(tk, clack(r, (2150, 1850)[k % 2], .016, .0002, 420, .45, .15, .06, 2), t, (1, .75)[k % 2])
        t += 0.5; k += 1
    hum = bp(sat(linehum(L, r) * 0.5, 2.0), 40, 2400); return limit(hp(tail(y + w * (0.25 + 0.75 * life) + (tk / max(np.abs(tk).max(), 1e-9) * 0.75 * lv + hum / rms(hum) * 0.16 * lv * (1 - 0.35 * e) * curve(L, (0, 0), (0.10, 1), (L - 0.5, 1), (L, 0))) * life, -46, 0.4), 45, 2), -1.0)
def telephone_rings(r, dur):
    """The one on the wall of the halt, two and two, in the next room."""
    from sfx_station import phone
    x = np.zeros(N(dur)); t = 0.0
    while t < dur - 1.5: add(x, phone(r, 1.3), t); t += 2.9
    return x
def raindrops(r, dur, e):
    """Canvas, a gutter, a tin plate that somebody has left out."""
    from sfx_cut import bubbles
    x = unit(bubbles(r, dur, 260 * e + 2, 900, 5200)) * 0.5 + unit(bp(pink(dur, r), 500, 5200)) * e * 0.35; [add(x, modal(0.2, [q, q * 1.52, q * 2.3], [1, .6, .3], [.05, .03, .02], .4), t, r.uniform(.6, 2.0)) for t in np.sort(r.uniform(0, dur - 0.25, int(2.2 * dur))) for q in (r.uniform(1100, 1500),)]; return x * e

# ── Part eleven ──────────────────────────────────────────────────────────────
HILL = {'office_close', 'office_nave', 'office_chapter', 'office_stair', 'office_crown_3', 'office_disclaim'}
def royal(text, d, r, alone=False):
    """The voice, and the other one. The lead is taken down two tones and a half and most of the interest is taken out of it: each sentence starts where it likes and is let down at the end. Under it the same breath is spoken again by somebody
    an octave lower with a longer throat, so the two are never apart by so much as a consonant. alone: only the first is left, a little higher and thinner."""
    import warnings; warnings.simplefilter('ignore'); import pyworld as pw
    x = A(sentences(text, {'bf_alice': 0.60, 'bf_lily': 0.40}, d['speed'], d['gap'], r)); f, t = pw.harvest(x, SR, f0_floor=90, f0_ceil=460); f = pw.stonemask(x, f, t, SR); sp, ap = pw.cheaptrick(x, f, t, SR), pw.d4c(x, f, t, SR); v = f > 0; m = np.median(np.log(f[v])); k = np.arange(len(f)) * 0.005
    e = follow(x, 0.01, 0.12); lvl = np.interp(k, T(len(x) / SR)[:len(x)], e); on = lvl > np.percentile(e, 90) * 0.03; fall = np.zeros(len(f)); i = 0
    while i < len(on):
        if on[i]:
            j = i
            while j < len(on) and on[j:j + 60].any(): j += 1  # a sentence: up to the next 0.3 s of nothing
            u = np.linspace(0, 1, j - i); fall[i:j] = 0.35 - 2.2 * u ** 2.2; i = j
        else: i += 1
    g = f.copy(); g[v] = np.exp(m + np.clip((np.log(f[v]) - m) * 0.66, -0.42, 0.42)) * 2 ** ((fall[v] + (-1.4 if alone else -2.5)) / 12) * (1 + 0.006 * np.sin(2 * np.pi * 5.2 * k[v])); y = fit(pw.synthesize(g, sp, np.clip(ap ** 0.96, 0, 1), SR), len(x))
    if alone: return y
    q = np.arange(sp.shape[1]); w = np.minimum(q / 0.87, sp.shape[1] - 1); lowsp = np.stack([np.interp(w, q, s) for s in sp]).copy(order='C'); z = fit(pw.synthesize(g * 0.5, lowsp, np.clip(ap ** 0.85, 0, 1), SR), len(x)); z = lp(z, 3200); out = y.copy(); add(out, z * rms(y) / max(rms(z), 1e-9), 0.009, 0.24); return out[:len(x)]
def trumpets(r):
    """Two notes for three trumpets, and one of them has the wrong day."""
    from instruments import brass
    b = np.zeros(N(1.5)); [add(b, mono(brass(r, n, L, 0.025, 0.12, 0.95, 1, rasp=1.1)), t) for n, t, L in ((('B4', 'G4'), 0.0, 0.20), (('B4', 'G4'), 0.25, 0.14), (('E5', 'B4'), 0.42, 0.72))]; return b / np.abs(b).max()
def outdoors11(dur=2.6):
    """A hill, and a town at the bottom of it that hears everything twice."""
    return taps(dur, [(t, g, f, 0) for t, g, f in ((0.021, .20, 5200), (0.067, .16, 4300), (0.173, .24, 3600), (0.231, .16, 3000), (0.412, .17, 2300), (0.56, .10, 1900), (0.83, .08, 1500), (1.24, .045, 1100))], 1)
def proclaimed(x, d, r):
    """Read out from the top of the tower in the rain, to whom it may concern. No horn and no wire: it has been listened to for so long that it carries. What is missing is the bottom, and what is added is the town."""
    x = comp(hp(x, 150), -27, 4.5, 0.004, 0.11); x = highshelf(peak(peak(x, 1500, 2.5, 0.8), 2900, 5, 0.9), 6500, -2); x = x / np.percentile(np.abs(x), 99.7); pre, post = 1.75, 2.1; n = N(pre) + len(x) + N(post); y = np.zeros(n); add(y, sat(x * 0.7, 1.35, 0.05), pre); lv = rms(y[N(pre):N(pre) + len(x)]); add(y, lp(hp(trumpets(r), 260), 4200), 0.05, 0.38 * np.abs(y).max())
    y = lp(y, 6800, 2); w = conv(hp(y, 260), outdoors11())[:n]; L = n / SR; rain = raindrops(r, L, curve(L, (0, 0), (0.5, 1), (L - 1.2, 1), (L, 0))); return limit(hp(tail(y + w * 0.62 + hp(rain, 700) / np.percentile(np.abs(rain), 99.9) * 0.16 * lv, -46, 0.5), 120, 2), -1.0)
def enthroned(x, d, r, near=True, dying=False):
    """Inside. Forty metres of wet salt and granite give every word back a little later and a good deal grander. near: it is overhead, so there is iron round the words, eight hoops that hum with the vowels, and chains that shift when it stops. dying: after the
    first sentence the hoops are only hoops, the room lets go of the voice from the back to the front, and what is left is as big as a person; then a drop."""
    from sfx_minster import naveir, drop11
    from sfx_yard import chainrun
    x = comp(hp(x, 95), -26, 4, 0.004, 0.11); x = highshelf(peak(peak(x, 260, 1.5, 0.9), 3000, 4.5, 0.8), 7000, 1.5); x = x / np.percentile(np.abs(x), 99.7); pre, post = 0.35, 4.2 if dying else 2.6; n = N(pre) + len(x) + N(post); y = np.zeros(n); add(y, sat(x * 0.6, 1.2, 0.05), pre); L = n / SR; Lx = len(x) / SR; lv = rms(y[N(pre):N(pre) + len(x)])
    e = smooth(np.minimum(follow(y, 0.006, 0.12) / np.percentile(np.abs(y[N(pre):N(pre) + len(x)]), 97), 1), 0.02); big = naveir(3.4, 1190, 1); w = unit(conv(hp(y, 200), big)[:n]) * lv * (0.30 if near else 0.52); life = np.ones(n) if not dying else curve(L, (0, 1), (pre + 0.42 * Lx, 1), (pre + 0.80 * Lx, 0.12), (pre + Lx, 0.0), (L, 0))
    if near: hoops = 208 * np.array([1, 1.004, 1.51, 1.52, 2.24, 2.26, 3.11, 4.02]); w = w + 0.13 * unit(ring(hp(y, 160), (hoops, np.array([1, .9, .8, .7, .6, .5, .35, .25]), np.array([.55, .52, .45, .42, .32, .30, .2, .14])))) * lv
    if near and not dying:
        c = np.zeros(n); t = 0.05
        while t < L - 1.0:
            if e[min(n - 1, N(t + 0.15))] > 0.12: t += 0.06; continue
            q = lp(norm(chainrun(r, 0.7, 5, (420, 1300), .07), 0), 2600); add(c, q, t, r.uniform(0.5, 1)); t += r.uniform(0.9, 1.6)
        w = w + c * 0.55 * lv * (1 - 0.85 * e)
    dr = np.zeros(n)
    for t in ([pre + Lx + 1.75] if dying else np.sort(r.uniform(0.1, L - 0.9, int(0.9 * L)))): add(dr, drop11(r, r.uniform(700, 1500) if not dying else 940), t, 1 if dying else r.uniform(0.2, 1))
    dr = dr + 0.8 * unit(conv(dr, big)[:n] + 1e-12) * rms(dr); wet_ = dr / max(np.abs(dr).max(), 1e-9) * (0.55 if not dying else 0.9) * lv; return limit(hp(tail(y + w * life + wet_, -48 if not dying else -56, 0.5), 70, 2), -1.0)
OUTSIDE = {'crown_notice', 'crown_notice_2'}; ROOMY = {'crown_nave', 'crown_chapter'}

# ── Part twelve ──────────────────────────────────────────────────────────────
OFFING = {'office_buoy', 'office_after', 'office_tier', 'office_gantry', 'office_lift_3'}
def hearty(text, d, r, loose=False):
    """Two big cheerful men in one, with a third as much melody again; and then the magnet has it: every syllable is drawn on to the nearest note of the ship's own scale (the hum is a G, a sixth of a semitone flat). It is at the note at once, a note a syllable, and it does not wander once it is there: he is always on the point of singing.
    loose: the hold weakens from the first sentence to the last."""
    import warnings; warnings.simplefilter('ignore'); import pyworld as pw
    x = A(sentences(text, {'am_fenrir': 0.55, 'am_puck': 0.45}, d['speed'], d['gap'], r)); f, t = pw.harvest(x, SR, f0_floor=65, f0_ceil=400); f = pw.stonemask(x, f, t, SR); sp, ap = pw.cheaptrick(x, f, t, SR), pw.d4c(x, f, t, SR); v = f > 0; m = np.median(np.log(f[v])); n = len(f)
    q = np.interp(np.arange(n), np.nonzero(v)[0], (np.log(f[v]) - m) * 1.3) / np.log(2) * 12 + 7; s = np.clip(q, -2, 19); notes = np.array([o + k for o in (-12, 0, 12) for k in (0, 2, 4, 5, 7, 9, 10)]); hold = s.copy()
    e = np.interp(np.arange(n) * 0.005, T(len(x) / SR)[:len(x)], smooth(follow(x, 0.004, 0.03), 0.012)); runs = np.flatnonzero(np.diff(np.concatenate([[0], v.astype(int), [0]]))).reshape(-1, 2)
    for a, z in runs:  # a run of voice is cut where it is quietest into pieces the length of a syllable, and every piece is one note
        cuts = [a]
        while z - cuts[-1] > 44: c = cuts[-1] + 18 + int(np.argmin(e[cuts[-1] + 18:min(cuts[-1] + 44, z - 16)])); cuts.append(c)
        for c0, c1 in zip(cuts, [*cuts[1:], z]): hold[c0:c1] = notes[np.argmin(np.abs(notes - np.median(s[c0:c1])))]
    hold = np.convolve(np.pad(hold, 2, 'edge'), np.ones(5) / 5, 'valid'); k = (0.93 * np.clip(1.15 - 1.5 * np.arange(n) / n, 0, 1) if loose else np.full(n, 0.93)); out = s * (1 - k) + hold * k; g = np.where(v, 97.0 * 2 ** (out / 12), 0.0)
    w = np.minimum(np.arange(sp.shape[1]) * 1.05, sp.shape[1] - 1); sp = np.stack([np.interp(w, np.arange(sp.shape[1]), z) for z in sp]).copy(order='C'); return fit(pw.synthesize(g, sp, np.clip(ap ** 1.1, 0, 1), SR), len(x))
def field(y, x, pre, r, off=None):
    """What the magnet does round the words. The hum closes in before the first of them and opens after the last; the pot rings at whole multiples of it; and a washer on the pole face buzzes with every vowel. off: the hum runs down from here to the end, in seconds."""
    from sfx_lodestar import magnet, contactor_, filings
    n = len(y); L = n / SR; end = pre + len(x) / SR; lv = rms(x); e = np.minimum(follow(y, 0.005, 0.10) / np.percentile(np.abs(x), 97), 1); on = curve(L, (0, 0), (max(pre - 0.10, .02), .3), (pre, 1), (end + .06, 1), (min(end + .34, L), 0), (L, 0)) if off is None else curve(L, (0, 0), (.03, 1), (off, .8), (end + .2, 0), (L, 0))
    k = 1.0 if off is None else 2 ** (-1.7 * np.clip((T(L)[:n] - off) / (end + .2 - off), 0, 1) ** 1.6); hum = fit(magnet(r, L, 1.0, k, 2.2), n); ringing = ring(hp(y, 120), (97.0 * np.array([1, 2, 3, 4, 5, 6, 8, 12.]), np.array([.5, .8, 1, .9, .6, .5, .35, .2]), np.array([.20, .22, .20, .16, .12, .10, .07, .04]))); wash = np.maximum(0, y / np.abs(y).max() - .32) * white(L, r)[:n]
    out = hum / rms(hum) * lv * on * (.20 - .10 * smooth(e, .02)) + unit(ringing) * lv * .21 * (1 if off is None else np.sqrt(on)) + unit(lp(hp(wash, 1800), 6500)) * lv * .085 * (1 if off is None else on); pk = np.abs(x).max()
    if off is None: add(out, lp(contactor_(r, 1, 520), 5200), max(0, pre - .13), .20 * pk); add(out, lp(contactor_(r, 1, 410), 4200), end + .10, .13 * pk)
    return out
def hailed(x, d, r):
    """Over nine miles of flat water, by the ship's hailer: a horn as big as a bath, very well meant. It comes a second time from the bar, and a third from the harbour wall."""
    x = comp(hp(x, 110), -26, 4, 0.004, 0.1); x = x / np.percentile(np.abs(x), 99.7); pre, post = .42, 1.9; n = N(pre) + len(x) + N(post); y = np.zeros(n); add(y, x, pre); y = y + field(y, x, pre, r); y = speaker(sat(y * .8, 1.5, .08), 210, 4600, ((430, 3, 1.1), (1500, 3.5, 1.0), (2900, 4.5, 1.1)))
    w = conv(hp(y, 240), taps(2.6, [(t, g, f, 0) for t, g, f in ((.09, .20, 3400), (.36, .20, 2600), (.71, .15, 1900), (1.24, .09, 1300), (1.9, .05, 900))], 1))[:n]; return limit(hp(tail(y + .62 * w, -46, .5), 120, 2), -1.0)
def plated(x, d, r, tank=False):
    """From nowhere in particular: the plates say it. The whole hull is his loudspeaker, so it is broad and brown and it comes from behind, and the room has it back."""
    from sfx_lodestar import holdair, tankair
    x = comp(hp(x, 90), -26, 4, 0.004, 0.1); x = peak(peak(x, 240, 2.5, .9), 2700, 5, .9); x = x / np.percentile(np.abs(x), 99.7); pre, post = .40, 2.6; n = N(pre) + len(x) + N(post); y = np.zeros(n); add(y, x, pre); y = y + field(y, x, pre, r) * 1.25; w = unit(conv(hp(y, 190), (tankair if tank else holdair)(2.8, 1491))[:n]) * rms(x); return limit(hp(tail(lp(sat(y * .7, 1.3, .05), 7600) + .30 * w, -46, .5), 75, 2), -1.0)
def overhead(x, d, r, dying=False):
    """Close by, five metres across, hanging over one's hat. dying: see the top of this file; at the end there is the sea."""
    from sfx_lodestar import deckair
    from sfx_cut import lap_
    x = comp(hp(x, 80), -26, 4, 0.004, 0.1); x = highshelf(peak(peak(x, 200, 2, .9), 2900, 4.5, .8), 7500, 1); x = x / np.percentile(np.abs(x), 99.7); pre, post = (.30, 2.6) if dying else (.24, .9); n = N(pre) + len(x) + N(post); y = np.zeros(n); add(y, x, pre); f_ = field(y, x, pre, r, pre + .22 * len(x) / SR if dying else None); y = sat(y * .65, 1.2, .05) / .65 + f_ * 1.3; w = unit(conv(hp(y, 200), deckair(1.0, 1492))[:n]) * rms(x); y = y + .20 * w
    if dying: add(y, lp(lap_(r, 1.2, 210), 1400), (n / SR) - 1.7, .22 * np.abs(x).max())
    return limit(hp(tail(y, -48 if not dying else -54, .4), 60, 2), -1.0)

SHIPSIDE = {'office_ship', 'office_ship_2', 'office_stern', 'office_keel', 'office_back', 'office_writer_3'}
def render(l):
    i, who = l['id'], l['speaker']; r = rng('voice', i); d = (LARK if who == 'LARK' else FORE).get(i) or D(1.1 if who == 'LARK' else 0.96); text = d['say'] or l['text']
    if who == 'LARK': raw = speak(text, {'af_heart': 1.0}, d['speed'], 'en-us'); return raw, lark(pauses(raw, *d['gap']), d, r)
    if who == 'PA': raw = speak(text, {'bf_emma': 1.0}, 1.0, 'en-gb'); return raw, pa(pauses(raw, 0.3, 0.45), d, r)
    if who == 'OFFICE':
        d = OFF.get(i) or D(0.97, 0, (0.42, 0.54)); die = i == 'office_die'; v = {'bf_emma': 1.0}; raw = sentences(text, v, d['speed'], d['gap'], r) if die else speak(text, v, d['speed'], 'en-gb'); x = raw if die else pauses(raw, *d['gap'])
        if i in BELOW: return raw, tannoy(x, d, r)
        if i in SHIPSIDE or i in CUTLINE or i in FROSTLINE or i in STATIONLINE or i in HILL or i in OFFING: return raw, trunk(x, d, r, i)
        if i == 'office_sign': y = at_table(x, d, r, i); q = signing(r); at = max(0.0, len(y) / SR - 0.55); z = np.zeros(max(len(y), N(at + 1.7))); add(z, y); add(z, lp(q, 6500), at, 0.11 * np.abs(y).max()); return raw, z
        if i == 'office_last': from sfx_office import ream; y = at_table(x, d, r, i); q = lp(ream(r, 1.3, .6), 5200); at = max(0.0, len(y) / SR - 0.25); z = np.zeros(N(at + 0.75)); add(z, y); add(z, q, at, 0.20 * np.abs(y).max() / np.abs(q).max()); return raw, z  # and shuts it
        if i == 'office_thaw':  # she says that she has stood up, and she has: one hears it between the first sentence and the second
            import re
            S = [pauses(speak(t.strip(), v, d['speed'], 'en-gb'), 0.16, 0.26) for t in re.findall(r'[^.!?]+[.!?]', text)]; x = np.concatenate([np.concatenate([s, np.zeros(N(g))]) for s, g in zip(S, (1.5, 0.8, 0.75, 0.02))]); y = at_table(x, d, r, i); add(y, lp(stood(r), 4200), 0.05 + len(S[0]) / SR + 0.12, 0.17 * np.abs(y).max()); return x, y
        if i == 'office_demand': y = at_table(x, d, r, i); q = lp(hp(telephone_rings(r, len(y) / SR + 1.9), 420), 3600); z = np.zeros(len(q)); add(z, y, 1.75); g = 1 - 0.62 * smooth(np.minimum(follow(z, 0.01, 0.2) / np.abs(y).max() * 3, 1), 0.05); return raw, limit(z + q / np.abs(q).max() * 0.26 * np.abs(y).max() * g, -1.0)  # it rings once before she looks up, and goes on
        if i == 'office_demand_2':  # the deed is parchment, and it is folded in eight
            from sfx_office import leaves
            y = at_table(x, d, r, i); q = lp(leaves(r, 0.8, np.sin(np.pi * T(0.8) / 0.8), 34), 6000); z = np.zeros(len(y) + N(0.72)); add(z, y, 0.72); add(z, q, 0.04, 0.17 * np.abs(y).max() / np.abs(q).max()); return raw, z
        if i == 'office_rain':  # and the chair, again, before she says that she has moved it
            import re
            S = [pauses(speak(t.strip(), v, d['speed'], 'en-gb'), 0.18, 0.30) for t in re.findall(r'[^.!?]+[.!?]', text)]; G = [0.95] * (len(S) - 2) + [1.55, 0.02]; x = np.concatenate([np.concatenate([s, np.zeros(N(g))]) for s, g in zip(S, G)]); y = at_table(x, d, r, i); L = len(y) / SR + 1.1; z = np.zeros(N(L)); add(z, y, 0.35); add(z, lp(stood(r), 4200), 0.35 + 0.05 + sum(len(s) / SR + g for s, g in zip(S[:-1], G)) - 1.42, 0.15 * np.abs(y).max())
            q = raindrops(r, L, curve(L, (0, 0), (0.6, 0.8), (L - 1.0, 1), (L, 0))); return x, limit(z + hp(q, 300) / np.percentile(np.abs(q), 99.9) * 0.085 * np.abs(y).max(), -1.0)
        if i in ('office_letter', 'office_letter_2'):  # under the awning, which drums: the seal goes, and the letter is opened out; and a penny is put down on the table where everybody can see it
            y = at_table(x, d, r, i); pre = 1.15 if i == 'office_letter' else 0.25; L = pre + len(y) / SR + 0.9; z = np.zeros(N(L)); add(z, y, pre); pk = np.abs(y).max()
            if i == 'office_letter': from sfx_office import leaves; q = lp(leaves(r, 0.75, np.sin(np.pi * T(0.75) / 0.75), 34), 6000); add(z, clack(r, 1500, .02, .0004, 300, .6, .2, .06, 2), 0.10, 0.12 * pk); add(z, q, 0.30, 0.17 * pk / np.abs(q).max())
            else: from sfx_minster import penny; add(z, lp(penny(r, 1.1), 7000), pre + len(speak(text.split('. ')[0] + '.', v, d['speed'], 'en-gb')) / SR + 0.10, 0.10 * pk)
            q = hp(raindrops(r, L, curve(L, (0, 0), (0.6, 0.8), (L - 1.0, 1), (L, 0))), 300); return raw, limit(z + q / np.percentile(np.abs(q), 99.9) * 0.085 * pk, -1.0)
        if i == 'office_mirror':  # out of doors, and nothing drips. The egg is a boiled one
            import re
            S = [pauses(speak(t.strip(), v, d['speed'], 'en-gb'), 0.18, 0.30) for t in re.findall(r'[^.!?]+[.!?]', text)]; G = [0.85, 1.5] + [0.9] * (len(S) - 3) + [0.02]; x = np.concatenate([np.concatenate([s, np.zeros(N(g))]) for s, g in zip(S, G)]); y = at_table(x, d, r, i); at = 0.05 + len(S[0]) / SR + G[0] + len(S[1]) / SR + 0.42
            for k in range(3): add(y, mix((modal(.06, np.array([1650, 2900, 4300]) * r.uniform(.97, 1.03), [1, .6, .3], [.010, .007, .004], .4), 1), (hp(white(.02, r), 2500) * dec(.02, .004), .3 + .25 * k)), at + .19 * k, 0.16 * np.abs(y).max())
            return x, y
        if i == 'office_letgo':  # `I enclosed a penny`: it has gone into the envelope while she was telling us, and the flap is stuck down before the last sentence
            import re
            from sfx_minster import penny; from sfx_office import leaves
            S = [pauses(speak(t.strip(), v, d['speed'], 'en-gb'), 0.18, 0.30) for t in re.findall(r'[^.!?]+[.!?]', text)]; G = [0.75] * (len(S) - 2) + [1.65, 0.02]; x = np.concatenate([np.concatenate([s, np.zeros(N(g))]) for s, g in zip(S, G)]); y = at_table(x, d, r, i); at = 0.05 + sum(len(s) / SR + g for s, g in zip(S[:-1], G)) - 1.50; pk = np.abs(y).max(); add(y, lp(penny(r, .5), 6000), at, .09 * pk); q = lp(leaves(r, .55, np.sin(np.pi * T(.55) / .55), 26), 6000); add(y, q, at + .55, .15 * pk / np.abs(q).max()); return x, y
        if i in TABLE: return raw, at_table(x, d, r, i)
        if i.startswith('office_hq_'): return raw, tower_pa(x, d, r)
        return raw, office_boss(x, d, r, {'office_die': 'die', 'office_closed': 'empty'}.get(i, '')) if i in VAULT else office(x, d, r)
    if who == 'PIT': y = signals(l, r); return y, y
    if who == 'WRITER':
        d = SORRY.get(i) or D(0.92, 0, (0.5, 0.7))
        if i == 'writer_die':  # sentence by sentence: he has lost the place, and looks for it longer each time
            import re
            S = [velvet(t.strip(), dict(d, speed=d['speed'] * k), r) for t, k in zip(re.findall(r'[^.!?]+[.!?]', text), (1.0, .97, .96, .92))]; x = np.concatenate([np.concatenate([pauses(s, 0.18, 0.3), np.zeros(N(g))]) for s, g in zip(S, (1.0, 1.55, 2.1, 0.02))]); return x, lantern(x, d, r, True)
        raw = velvet(text, d, r); x = pauses(raw, *d['gap']); return raw, (loudhailer if i in HAIL else lantern)(x, d, r)
    if who == 'RECEIVER': d = LOTS.get(i) or D(1.24, 0, (0.26, 0.32)); x = clerk(text, d, r); return x, harbour(x, d, r) if i in FAR else wheelhouse(x, d, r, i == 'receiver_die')
    if who == 'TRUSTEE': d = KEPT.get(i) or D(0.89, 0, (0.55, 0.75)); x = solicitor(text, d, r); return x, works_horn(x, d, r) if i in MOLE else presshead(x, d, r, i == 'trustee_die')
    if who == 'CHARGE': d = HOLD10.get(i) or D(0.93, 0, (0.46, 0.58)); x = teller(text, d, r); return x, switchboard(x, d, r) if i in BELLS else jars(x, d, r, i == 'charge_die')
    if who == 'CROWN': d = THRONE.get(i) or D(0.91, 0, (0.50, 0.68)); die = i == 'crown_die'; x = royal(text, d, r, die); return x, proclaimed(x, d, r) if i in OUTSIDE else enthroned(x, d, r, i not in ROOMY, die)
    if who == 'LIFT': d = HOY.get(i) or D(1.08, 0, (0.28, 0.42)); die = i == 'lift_die'; x = hearty(text, d, r, die); return x, hailed(x, d, r) if i in ('lift_hail', 'lift_hail_2') else plated(x, d, r, i == 'lift_tier') if i in ('lift_hold', 'lift_tier') else overhead(x, d, r, die)
    if who == 'CHAIR': d = OLD.get(i) or D(0.86, 0, (0.5, 0.6)); y = chairman(d['say'] or l['text'], d, r, i == 'chair_die'); return y, y
    if who == 'DISPATCH':
        d = DISP.get(i) or D(1.0, 0, (0.45, 0.52)); raw = sentences(text, {'bm_fable': 0.6, 'bm_daniel': 0.4}, d['speed'], d['gap'], r); x = exact(raw, 0.62, 3.6); return raw, dispatch_boss(x, d, r, i == 'dispatch_die') if i in TOWER else dispatch(x, d, r)
    if who == 'AUDITOR':
        d = AUDIT.get(i) or D(0.94); raw = speak(text, {'bf_isabella': 0.5, 'af_kore': 0.5}, d['speed'], 'en-gb'); x = exact(pauses(raw, *d['gap']), 0.40 if i in CRANE else 0.50, -1.0 if i in CRANE else -0.5); return raw, (auditor_boss if i in CRANE else auditor)(x, d, r)
    v = {'bm_george': 0.55, 'am_onyx': 0.45}
    if i in BOSS: raw = speak(text, v, d['speed'] * 1.12, 'en-gb'); return raw, foreman_boss(pauses(raw, *d['gap']), d, r)
    raw = speak(text, v, d['speed'], 'en-gb'); return raw, foreman(pauses(raw, *d['gap']), d, r)

if __name__ == '__main__':
    only = set(sys.argv[1:]); f = OUT / 'voice/durations.json'; f.parent.mkdir(parents=True, exist_ok=True); durs = json.loads(f.read_text()) if f.exists() else {}; tot = 0; import dsp
    for l in SCRIPT:
        if only and l['id'] not in only: continue
        raw, y = render(l); mates = {f: f.read_bytes() for f in (OUT / 'voice').glob(f"{l['id']}_*.mp3") if f.stem[len(l['id']) + 1:].isdigit()}; e = export(l['id'], y, folder='voice', kbps=64); p = OUT / 'voice' / f"{l['id']}_1.mp3"; q = OUT / 'voice' / f"{l['id']}.mp3"; p.replace(q); [f.write_bytes(b) for f, b in mates.items()]  # `lark_store` must not take `lark_store_1` for one of its own takes
        e['files'] = [f"voice/{l['id']}.mp3"]; durs[l['id']] = round(len(y) / SR, 2); tot += len(y) / SR
        if l['id'] in DECK: d = LARK[l['id']]; k = l['id'] + '_deck'; z = lark_deck(pauses(raw, *d['gap']), d, rng('deck', l['id'])); e2 = export(k, z, folder='voice', kbps=64); (OUT / 'voice' / f'{k}_1.mp3').replace(OUT / 'voice' / f'{k}.mp3'); e2['files'] = [f'voice/{k}.mp3']; assert abs(len(z) - len(y)) < N(0.02), k
        print(f"{l['id']:20s} raw {len(raw) / SR:5.2f}  out {len(y) / SR:5.2f}  loud {e['loud'][0]:6.1f}  lufs {lufs(y):6.1f}", flush=True)
    durs = {l['id']: durs[l['id']] for l in SCRIPT if l['id'] in durs}; s = json.dumps(durs, indent=1) + '\n'; f.write_text(s); (ROOT / 'src/audio').mkdir(exist_ok=True); (ROOT / 'src/audio/voice-durations.json').write_text(s); dsp.flush('voice'); print(len(durs), 'lines', round(tot, 1), 's')
