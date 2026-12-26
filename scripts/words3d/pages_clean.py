exec(open('/tmp/bl/clean.py').read().replace("on-*.png","pg-*.png").split("p='/home/claude")[0].replace("public/words/{k}","public/words/p-{k}")); print({k:v for k,v in H.items()})
