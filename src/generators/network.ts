import type { ProjectSpec } from '../types.js';
import { boardById } from '../catalog/boards.js';

export interface NetworkPlan {
  hosts: Array<{ node: string; hostname: string; ip: string; link: string }>;
  brokerHost: string | null;
  topics: string[];
  markdown: string;
  mosquittoConf: string | null;
}

/** Static addressing, hostnames, MQTT topic scheme and broker placement.
 * The broker lands on the first Linux node; all-microcontroller fleets get
 * a note to run it on the LAN instead. */
export function planNetwork(spec: ProjectSpec): NetworkPlan {
  const hosts = spec.nodes.map((n, i) => ({
    node: n.id,
    hostname: `${slug(spec.name)}-${slug(n.id)}`,
    ip: `${spec.network.subnet}.${10 + i}`,
    link: n.link,
  }));

  const linuxNode = spec.nodes.find((n) => boardById(n.boardId).runtime === 'linux-python');
  const brokerHost = spec.network.transport === 'mqtt' ? (linuxNode ? `${slug(spec.name)}-${slug(linuxNode.id)}` : null) : null;

  const topics = spec.nodes.flatMap((n) =>
    n.sensorIds.map((sid) => `${slug(spec.name)}/${slug(n.id)}/${sid}`),
  );

  const md: string[] = [`# Network plan — ${spec.name}`, ''];
  md.push(`Subnet: \`${spec.network.subnet}.0/24\` (router at \`${spec.network.subnet}.1\`)`, '');
  md.push('| Node | Hostname | Static IP | Link |', '| --- | --- | --- | --- |');
  for (const h of hosts) md.push(`| ${h.node} | ${h.hostname} | ${h.ip} | ${h.link} |`);
  md.push('');
  if (spec.network.transport === 'mqtt') {
    if (brokerHost) {
      md.push(`MQTT broker: \`${brokerHost}\` (mosquitto, port 1883, LAN only — see mosquitto.conf).`);
    } else {
      md.push('MQTT broker: no Linux node in the fleet — run mosquitto on any always-on LAN machine.');
    }
    md.push('', 'Topics:', ...topics.map((t) => `- \`${t}\``));
  } else {
    md.push('Transport: HTTP — each node POSTs JSON readings to the collector URL.');
  }
  md.push('');

  const mosquittoConf =
    spec.network.transport === 'mqtt'
      ? ['listener 1883', 'allow_anonymous true', '# LAN-only prototype config: put real credentials in place before any WAN exposure', ''].join('\n')
      : null;

  return { hosts, brokerHost, topics, markdown: md.join('\n'), mosquittoConf };
}

export function slug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}
