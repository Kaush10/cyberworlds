// Built separately for the browser walkthrough. The published game carries no pilots.
import { Pilot } from '../src/worlds/meridian/pilot';
import { gardenPilot } from '../src/worlds/canopy/pilot';
import { zenithPilot } from '../src/worlds/zenith/pilot';
import { archivePilot } from '../src/worlds/archive/pilot';
import { mountainPilot } from '../src/worlds/mountain/pilot';
import { heliosPilot } from '../src/worlds/helios/pilot';
import { continuumPilot } from '../src/worlds/continuum/pilot';

window.pilots = [(w) => new Pilot(w), gardenPilot, zenithPilot, archivePilot, mountainPilot, heliosPilot, continuumPilot];
