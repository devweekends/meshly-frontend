import { Link } from "react-router-dom";
import { Button } from "../components/ui/button";
import { OneLook, TwoRoads } from "./kvm-and-pvm-figures";
import { Article, Bullets, type Part } from "./parts";

// Post: how lab machines run with KVM, and with PVM where a server has no
// virtualization. What it says is what the agent (meshly-agent,
// internal/labsvm and internal/microvm) does.

const Out = ({ to, children }: { to: string; children: string }) => <a className="link" href={to} target="_blank" rel="noreferrer">{children}</a>;

const parts: Part[] = [
  ["kernel", "A guest who needs a whole kernel", (
    <>
      <p>
        Some computers on Meshly run hands-on labs. A learner presses Start, gets a Linux machine with a terminal, and is told to become root and break
        things. They start Docker in it, restart system services, mount disks and wreck the network settings. That is the point of a lab.
      </p>
      <p>
        A container is the wrong box for this. It is light because it shares the kernel of the computer it runs on, and these labs want a kernel that they can
        treat as their own. So each lab gets a microVM: a virtual machine with its own kernel, and little else, so that it starts quickly.
      </p>
      <p>On many computers that is easy. On many of the servers people rent, it looks impossible.</p>
    </>
  )],
  ["need", "What a virtual machine needs", (
    <>
      <p>
        A kernel expects to own the computer. It decides which memory belongs to whom, and programs come to it for everything they can't do themselves. If you
        run a second kernel on top of the first, something has to play the part of the computer for it.
      </p>
      <p>
        Modern processors can do that. Intel calls it VT-x, AMD calls it AMD-V. The processor gets an extra mode in which a guest kernel works as if it were
        alone, and it goes back and forth between that kernel and its programs without asking anyone. Linux offers this mode to ordinary programs under the
        name <Out to="https://docs.kernel.org/virt/kvm/index.html">KVM</Out>, through a file called <code>/dev/kvm</code>. One more program opens that file and
        builds a machine from it: disks, a network card, a console. Ours is <Out to="https://firecracker-microvm.github.io/">Firecracker</Out>, which was made
        for small machines in large numbers.
      </p>
      <p>
        Now rent an ordinary cloud server and look for <code>/dev/kvm</code>. Often it isn't there. A rented server is a virtual machine already, and its
        provider decides whether it may have virtual machines of its own. Many providers say no. People share servers like that with Meshly, with memory to
        spare, and not one lab could start on them.
      </p>
    </>
  )],
  ["pvm", "The same job, in software", (
    <>
      <p>
        PVM is a way to have KVM without the processor's help. We use it. We didn't invent it. It comes from engineers at Ant Group and university researchers, who had the same problem:
        machines that need their own kernel, inside rented machines that don't allow it. They described it
        in <Out to="https://ranger.uta.edu/~jrao/papers/sosp23.pdf">a paper at SOSP 2023</Out>, and proposed it for Linux
        in <Out to="https://lkml.iu.edu/hypermail/linux/kernel/2402.3/02173.html">a series of patches</Out> in February 2024. There they also say
        that Ant Group and Alibaba Cloud use it in production.
      </p>
      <p>
        The idea is almost cheeky. If the processor won't run a guest kernel as a kernel, run it as an ordinary program, next to the programs it looks after.
        Whenever one of them does something that only a real kernel may do, the processor stops it and calls the server's kernel, as it would for any program.
        PVM waits there, and plays the part that the processor plays elsewhere.
      </p>
      <p>Follow one system call, and then one piece of new memory, on both roads:</p>
      <TwoRoads />
      <p>
        The first half shows why PVM is usable at all. A system call makes a detour, but a short one. The switcher goes straight from the program to the
        guest's kernel, and leaves the rest of the server's kernel asleep.
      </p>
      <p>
        The second half shows where it hurts. The processor can only read one page table here, and it must not be one that a guest can write as it likes. So
        PVM keeps a second table, in step with the first. This is called <Out to="https://docs.kernel.org/virt/kvm/x86/mmu.html">shadow paging</Out>, and it is
        older than the processors' virtualization. A program that changes its memory all the time, or starts a lot of other programs, pays for it again and
        again. The authors name this as PVM's largest drawback.
      </p>
    </>
  )],
  ["look", "One look, three answers", (
    <>
      <p>When Meshly's agent starts on a computer, it looks at what is there, and comes to one of three answers.</p>
      <OneLook />
      <p>
        For the learner nothing changes: the same lab, the same terminal, the same checks. Under it, three things are different on PVM.
      </p>
      <Bullets
        items={[
          <>
            <b>Another program builds the machine.</b> We start labs from a snapshot of a machine that is already prepared, and a snapshot must hold every register
            of its processor. PVM adds a few registers of its own. Firecracker's snapshots leave them out, so a lab woken from one fails.{" "}
            <Out to="https://www.cloudhypervisor.org/">Cloud Hypervisor</Out> saves every register that the kernel lists. So that is what we use on PVM.
          </>,
          <>
            <b>The server needs another kernel.</b> Ubuntu and Debian don't come with PVM, so the owner installs a kernel that has it, with one command, and
            restarts. A server that doesn't come back from a restart is a bad day. So we set the new kernel for the next start only. If it fails, one more
            restart brings back the old one. Only once it runs does it become the one that the server starts with.
          </>,
          <><b>So does the lab.</b> A guest under PVM must know that it runs as a program. The lab's kernel is built for that, from the same source.</>,
        ]}
      />
      <p>All of that is behind one switch in the code. Everything above it, from the terminal to the checks, doesn't know which of the two it runs on.</p>
    </>
  )],
  ["cost", "What it costs", (
    <>
      <p>
        <b>Waking up takes longer.</b> On a development machine with KVM, a prepared lab machine answered about 0.2 s after we asked for it. Starting one from
        nothing took about 5 s. That was on 1 December 2026. On a rented server with four cores and no virtualization, a machine with 512 MB took 0.8 to 2 s to
        wake under PVM, on 31 December 2026. These are two different computers, so don't read it as a race. It does say that both are quick enough for somebody
        who has just pressed Start.
      </p>
      <p>
        <b>Copies don't share memory.</b> With Firecracker, ten machines woken from one snapshot share every piece of memory that none of them has changed. With
        Cloud Hypervisor, each holds all of its own. The same server fits fewer labs.
      </p>
      <p>
        <b>It is x86 only, and it needs the whole server.</b> PVM is written for 64-bit x86 processors. And a rented "server" that is really a container can't
        have it, because its kernel belongs to the provider.
      </p>
      <p>
        <b>There is a kernel to follow.</b> PVM isn't part of the Linux that distributions ship. The server's kernel comes from another open source project,{" "}
        <Out to="https://github.com/cocoonstack/pvm">cocoonstack</Out>, and we build the lab's kernel to match it. When either changes, we have to test the two
        together again.
      </p>
      <p>
        So PVM doesn't replace KVM here. If a computer with the processor's own virtualization has room, the lab goes there first. PVM is for the servers that
        would otherwise sit out.
      </p>
    </>
  )],
  ["lesson", "What we take from it", (
    <>
      <p>
        It is easy to write down "needs virtualization" as a fact about the world. It is a fact about one way of doing it. The useful question is smaller: which
        parts of the processor's job does a lab really need, and can software do them at a price we can live with?
      </p>
      <p>
        The code is open: the look at the computer, both ways to build a machine, and the command that installs PVM's kernel are
        in <Out to="https://github.com/devweekends/meshly-agent">meshly-agent</Out>. What the labs do with these machines is a post of its
        own: <Link className="link" to="/blog/edorax-labs">a fresh Linux machine for everyone who presses Start</Link>.
      </p>
      <Button asChild size="lg" className="mt-7 min-h-11"><Link to="/guides/share-a-server">Share a server</Link></Button>
    </>
  )],
];

export default function KvmAndPvm() {
  return <Article parts={parts} />;
}
