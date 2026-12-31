export type BikeId = 'ridge' | 'fang' | 'scrub' | 'trail' | 'dart';
export type Bike = {
  id: BikeId; name: string; numeral: string; line: string; price: number; power: string; torque: string; weight: string;
  specs: [string, string][]; own: FinishId;
};
export type FinishId = 'orange' | 'black' | 'white' | 'blue';

export const FINISHES: { id: FinishId; name: string; hex: string; paint: string; panel: string; trim: string }[] = [
  { id: 'orange', name: 'Factory orange', hex: '#ff6600', paint: '#ff6600', panel: '#ff6600', trim: '#1b1b1e' },
  { id: 'black', name: 'Stealth black', hex: '#26272b', paint: '#ff6600', panel: '#222327', trim: '#0f0f11' },
  { id: 'white', name: 'Podium white', hex: '#efece6', paint: '#ff6600', panel: '#efece6', trim: '#1f5fbf' },
  { id: 'blue', name: 'Factory blue', hex: '#1f5fbf', paint: '#ff6600', panel: '#1f5fbf', trim: '#14161c' },
];

const specs = (e: string, p: string, t: string, w: string, f: string, s: string): [string, string][] =>
  [['Engine', e], ['Power', p], ['Torque', t], ['Weight', w], ['Fuel capacity', f], ['Seat height', s]];

export const BIKES: Bike[] = [
  { id: 'ridge', name: 'Ridge 1290 S', numeral: '1290', line: 'Ready to ride. Ready to explore.', price: 2150000, power: '160 HP', torque: '138 Nm', weight: '229 kg', own: 'black',
    specs: specs('1301cc, V-Twin', '160 HP @ 9000 rpm', '138 Nm @ 6500 rpm', '229 kg (kerb)', '23 L', '849 mm') },
  { id: 'fang', name: 'Fang 1390 R', numeral: '1390', line: 'Ready to race. Ready to win.', price: 2400000, power: '190 HP', torque: '145 Nm', weight: '197 kg', own: 'orange',
    specs: specs('1350cc, V-Twin', '190 HP @ 10,000 rpm', '145 Nm @ 8000 rpm', '197 kg (kerb)', '17.5 L', '834 mm') },
  { id: 'scrub', name: 'Scrub 350 F', numeral: '350', line: 'Ready to climb. Ready to conquer.', price: 1250000, power: '43 HP', torque: '44 Nm', weight: '111 kg', own: 'white',
    specs: specs('350cc, Single-cyl, SOHC', '43 HP @ 9000 rpm', '44 Nm @ 7000 rpm', '111 kg (dry)', '9.5 L', '955 mm') },
  { id: 'trail', name: 'Trail 390 R', numeral: '390', line: 'Ready to ride. Ready to dominate.', price: 450000, power: '44 HP', torque: '39 Nm', weight: '128 kg', own: 'orange',
    specs: specs('399cc, Single-cyl', '44 HP @ 8500 rpm', '39 Nm @ 6500 rpm', '128 kg (dry)', '9 L', '890 mm') },
  { id: 'dart', name: 'Dart RC 390', numeral: 'RC', line: 'Ready to race. Ready to dominate.', price: 330000, power: '43 HP', torque: '37 Nm', weight: '172 kg', own: 'blue',
    specs: specs('373cc, Single-cyl', '43 HP @ 9000 rpm', '37 Nm @ 7000 rpm', '172 kg (kerb)', '13.7 L', '824 mm') },
];
export const bikeById = (id: BikeId) => BIKES.find((b) => b.id === id)!;
export const rupees = (n: number) => '₹' + n.toLocaleString('en-IN');
export const NAV = [['home', 'Home'], ['bikes', 'Bikes'], ['riders', 'Riders'], ['types', 'Types'], ['engineering', 'Engineering'], ['blogs', 'Blogs'], ['trade', 'Trade'], ['contact', 'Contact']] as const;
