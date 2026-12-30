function Figure({ name, caption, description }: { name: string; caption: string; description: string }) {
  return (
    <figure className="figure">
      <img src={`/garden/${name}.svg`} width="640" height="200" alt={description} />
      <figcaption>{caption}</figcaption>
    </figure>
  );
}
export function KitchenGarden() {
  return (
    <>
      <p>A kitchen garden does not need much room. Two beds the size of a door will keep one household in salad from May until the first frost.</p>
      <p>Mulch gives you and your plants one steady season. It holds water in the soil, keeps weeds down, and saves you an hour with the hose each week.</p>
      <p className="jump"><a href="#two-beds">Read about the beds</a> · <a href="#keep-a-record">Keep a record</a></p>
      <h2 id="two-beds">Two beds, one plan</h2>
      <p>Put tall plants on the north side so that they do not shade the rest. Leave a path wide enough to kneel on.</p>
      <Figure name="beds" caption="Beans at the back, lettuce in front." description="Two rectangular beds side by side with a path between them." />
      <p>Swap the beds each year. The bed that held beans last summer suits leaves this summer, because beans leave the soil richer than they found it.</p>
      <blockquote>Plant what you like to eat, and plant less of it than you think.</blockquote>
      <section id="keep-a-record">
        <h2>Keep a record</h2>
        <p>Write down what you planted, the date, and what came of it. A single page is enough, and <a href="https://example.com/planting-calendar">a planting calendar</a> can fill in the rest.</p>
      </section>
    </>
  );
}
